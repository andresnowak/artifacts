import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { client } from '../exchange.js';
import { createWorkspace } from '../src/server.js';

test('tab selections are ephemeral, revision-bound, and apply only to the inspected range or shapes', async t => {
  const server = createWorkspace(':memory:');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = 'http://127.0.0.1:' + server.address().port;
  const request = client('test', url);
  const stream = await fetch(url + '/api/events?tab=one');
  let seq = 0;
  const select = (id, target) => request('/' + id + '/selection', {
    tab: 'one', base: 1, target, seq: ++seq, instruction: 'Check this',
  });
  await request('/note', { base: 0, kind: 'document', value: 'one and one' });
  const quote = await select('note', { quote: 'one' });
  await assert.rejects(request('/note/apply', { token: quote.token, value: 'two' }), /exact Markdown/);
  const { token } = await select('note', { start: 8, end: 11 });
  const [selection] = await request('?selection');
  assert.equal(selection.text, 'one');
  assert.equal(selection.instruction, 'Check this');
  assert.equal((await request('/note/history')).length, 1);
  await assert.rejects(request('/note/apply', { token: quote.token, value: 'two' }), /expired/);
  await request('/note/apply', { token, value: 'two' });
  assert.equal((await request('/note')).value, 'one and two');
  await assert.rejects(request('/note/apply', { token, value: 'three' }), /expired/);
  assert.deepEqual(await request('?selection'), []);

  const elements = ['a', 'b'].map(id => ({ id, type: 'rectangle', x: 20, y: 40 }));
  await request('/board', { base: 0, kind: 'canvas', value: { elements, files: {} } });
  const shape = await select('board', { ids: ['b'] });
  await assert.rejects(request('/board/apply', { token: shape.token, value: { id: 'c' } }), /Invalid/);
  await request('/board/apply', { token: shape.token, value: { strokeColor: '#123abc' } });
  const [a, b] = (await request('/board')).value.elements;
  assert.deepEqual(a, elements[0]);
  assert.equal(b.strokeColor, '#123abc');
  assert.equal(b.x, 20);

  await request('/note/selection', { tab: 'one', base: 2, seq: ++seq, target: { start: 0, end: 3 } });
  await stream.body.cancel();
  for (let n = 0; n < 20 && (await request('?selection')).length; n++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.deepEqual(await request('?selection'), []);
});
