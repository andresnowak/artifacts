import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openStore } from '../src/store.js';
import { createWorkspace } from '../src/server.js';

const original = { actor: 'human', base: 0, kind: 'document', value: 'One two two' };

test('multiple changes succeed together or leave no revision behind', t => {
  const store = openStore(':memory:');
  t.after(store.close);
  store.commit('notes', original);
  const first = { find: 'One', replace: 'Three' };
  for (const find of ['two', 'absent']) {
    assert.throws(() => store.commit('notes', {
      base: 1, actor: 'agent', edits: [first, { find, replace: 'X' }],
    }), /exactly once/);
    assert.equal(store.read('notes').value, original.value);
    assert.equal(store.history('notes').length, 1);
  }
  store.commit('notes', {
    base: 1, actor: 'agent', edits: [first, { find: 'two two', replace: 'four' }],
  });
  assert.equal(store.read('notes').value, 'Three four');
  assert.equal(store.read('notes', 1).value, original.value);
  assert.deepEqual(store.history('notes').map(row => row.revision), [2, 1]);
});

test('the server rejects embedded content rather than silently losing it on the next edit', t => {
  const store = openStore(':memory:');
  t.after(store.close);
  for (const type of ['iframe', 'embeddable']) {
    const value = { elements: [{ id: 'example', type }], files: {} };
    assert.throws(() => store.commit('scene', { kind: 'canvas', actor: 'agent', base: 0, value }),
      { status: 400, message: /Embedded content/ });
  }
  assert.deepEqual(store.list(), []);
});

test('canvas scenes persist across restarts and retain their type', t => {
  const dir = mkdtempSync(join(tmpdir(), 'workspace-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'workspace.db');
  const store = openStore(file);
  const value = { elements: [{ id: 'router', type: 'rectangle', x: 20 }], files: {} };
  store.commit('scene', { kind: 'canvas', actor: 'human', base: 0, value });
  store.close();
  const reopened = openStore(file);
  t.after(reopened.close);
  assert.throws(() => reopened.commit('scene', { ...original, base: 1 }), /kind/);
  assert.throws(() => reopened.commit('scene', { base: 1, actor: 'agent', value: {} }), /scene/);
  assert.deepEqual(reopened.read('scene').value, value);
});

test('two clients racing from the same revision produce one commit and one conflict', async t => {
  const server = createWorkspace(':memory:');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  const write = (data, headers = {}) => fetch(url + '/artifacts/notes', {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
  assert.equal((await write(original, { origin: 'https://example.org' })).status, 403);
  assert.equal((await write(original)).status, 200);
  const stream = await fetch(url + '/events');
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
  const readList = async () => JSON.parse((await reader.read()).value.slice('data: '.length));
  assert.equal((await readList())[0].revision, 1);
  const results = await Promise.all(['human', 'agent'].map(actor => write({ actor, base: 1, value: actor })));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const [changed] = await readList();
  assert.equal(changed.revision, 2);
  assert.equal('value' in changed, false);
  const head = await (await fetch(url + '/artifacts/notes')).json();
  assert.equal(head.value, changed.actor);
  assert.equal((await (await fetch(url + '/artifacts/notes/history')).json()).length, 2);
  await reader.cancel();
});
