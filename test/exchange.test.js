import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { formatArtifact, formatHTML, parseArtifact } from '../exchange.js';
import { createWorkspace } from '../src/server.js';

test('HTML embeds only the selected content as inert JSON, without deleted shapes or unused images', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('ARTIFACT_DATA'));
  const note = { id: 'draft', kind: 'document', value: 'A </script> $& 🌱' };
  const { filename, text } = await formatHTML({ ...note, actor: 'private' });
  assert.equal(filename, 'draft.html');
  assert.ok(!text.includes('<'));
  assert.deepEqual(JSON.parse(text), note);

  const value = {
    elements: [{ id: 'old', type: 'text', isDeleted: true }, { id: 'new', type: 'rectangle' }],
    files: { unused: { dataURL: 'data:image/png;base64,AA==' } },
  };
  const board = await formatHTML({ id: 'sketch', kind: 'canvas', value });
  assert.deepEqual(JSON.parse(board.text).value, { elements: [value.elements[1]], files: {}, appState: {} });
});

test('offline documents include Mermaid only for diagram blocks and keep the source inert', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async path => {
    requests.push(path);
    return new Response(path.endsWith('.js') ? 'engine();' : '<!--DIAGRAMS-->ARTIFACT_DATA');
  });
  const note = { id: 'sample', kind: 'document', value: 'How to use Mermaid' };
  await formatHTML(note);
  assert.deepEqual(requests, ['/viewer-document.html']);
  for (const fence of ['```mermaid', '~~~ Mermaid']) {
    const value = fence + '\\nflowchart LR\\nA --> B\\n' + fence.slice(0, 3) + '\\n</script>';
    const { text } = await formatHTML({ ...note, value });
    assert.equal(requests.at(-1), '/mermaid.min.js');
    assert.match(text, /id="mermaid-source">engine\(\);<\/script>/);
    assert.equal(JSON.parse(text.split('</script>')[1]).value, value);
  }
});

test('canvas exchange keeps embedded images and scene settings in standard Excalidraw JSON', () => {
  const value = {
    elements: [{ id: 'photo', type: 'image', fileId: 'a', x: 3 }],
    appState: { viewBackgroundColor: '#fafafa' },
    files: { a: { id: 'a', dataURL: 'data:image/png;base64,AA==', mimeType: 'image/png', created: 1 } },
  };
  const { filename, text } = formatArtifact({ id: 'drawing', kind: 'canvas', value });
  assert.equal(filename, 'drawing.excalidraw');
  assert.deepEqual(JSON.parse(text), { type: 'excalidraw', version: 2, source: 'artifacts', ...value });
  assert.deepEqual(parseArtifact(filename, text), { kind: 'canvas', value });
  assert.deepEqual(parseArtifact(filename, '{"type":"excalidraw","elements":[]}').value,
    { elements: [], appState: {}, files: {} });
});

test('rejects unsupported formats, malformed scenes, and missing or remote image data', () => {
  assert.throws(() => parseArtifact('notes.txt', 'hello'), /\.md/);
  const parse = scene => parseArtifact('test.excalidraw', JSON.stringify(scene));
  assert.throws(() => parse({ type: 'excalidrawlib', elements: [] }), /scene/);
  assert.throws(() => parse({ elements: [{}] }), /scene/);
  const elements = [{ type: 'image', id: 'a', fileId: 'b' }];
  assert.throws(() => parse({ elements }), /embedded/);
  assert.throws(() => parse({ elements, files: { b: { dataURL: 'https://example.org/a.png' } } }), /embedded/);
});

test('CLI imports with an explicit base for updates and exports exact Markdown bytes without clobbering', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'exchange-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const server = createWorkspace(':memory:');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
  const run = (command, ...args) => promisify(execFile)(process.execPath, [cli, command, 'notes', ...args], {
    cwd: dir, env: { ...process.env, PORT: String(server.address().port) },
  });

  const bytes = Buffer.from('\uFEFF# Résumé\r\n\r\nNo final newline');
  writeFileSync(join(dir, 'input.md'), bytes);
  await run('import', 'input.md');
  writeFileSync(join(dir, 'input.md'), 'changed');
  await assert.rejects(run('import', 'input.md'), /Conflict/);
  await run('import', 'input.md', '1');
  await run('export', 'output', '1');
  await assert.rejects(run('export', 'output.md'), /EEXIST/);
  await assert.rejects(run('export', 'wrong.excalidraw'), /\.md/);
  assert.deepEqual(readFileSync(join(dir, 'output.md')), bytes);
});
