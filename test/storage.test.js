import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../src/store.js';

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'storage-'));
  t.after(() => rmSync(dir, { recursive: true }));
  return join(dir, 'workspace.db');
}

const image = 'data:image/png;base64,' + Buffer.alloc(4096, 123).toString('base64');
function scene(id) {
  return { elements: [{ id, type: 'image', fileId: id }], files: { [id]: { id, dataURL: image } } };
}

test('patches replay across checkpoints and a restart, including Unicode and truncation', t => {
  const filename = workspace(t);
  const store = openStore(filename);
  const values = [];
  for (let base = 0; base < 104; base++) {
    const value = 'start ' + (base % 2 ? '🌳' : '🌱') + base + '壱'.repeat(500);
    values.push(value);
    store.commit('doc', { kind: 'document', base, actor: 'human', value });
  }
  store.commit('doc', { base: 104, actor: 'agent', value: '' });
  values.push('');
  store.close();

  const reopened = openStore(filename);
  t.after(reopened.close);
  values.forEach((value, index) => assert.equal(reopened.read('doc', index + 1).value, value));
  assert.deepEqual(reopened.read('doc'), reopened.read('doc', 105));
  assert.throws(() => reopened.read('doc', 106), { status: 404 });
  const db = new DatabaseSync(filename, { readOnly: true });
  t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
  const snapshots = db.prepare('SELECT revision FROM revisions WHERE snapshot IS NOT NULL ORDER BY revision').all();
  assert.deepEqual(snapshots.map(row => row.revision), [1, 50, 100, 105]);
  assert.ok(db.prepare('SELECT MAX(length(patch)) AS size FROM revisions').get().size < 32);
});

test('one immutable file serves different scenes and old revisions without exposing filesystem paths', t => {
  const filename = workspace(t);
  const store = openStore(filename);
  t.after(store.close);
  for (const id of ['a', 'b']) store.commit(id, { kind: 'canvas', actor: 'human', base: 0, value: scene(id) });
  store.commit('a', { base: 1, actor: 'agent', value: { elements: [], files: {} } });
  const dir = join(filename, '..', 'assets');
  const files = readdirSync(dir);
  assert.equal(files.length, 1);
  const path = join(dir, files[0]);
  assert.equal(readFileSync(path).length, 4096);
  assert.deepEqual(store.read('a', 1).value, scene('a'));
  assert.deepEqual(store.read('b').value, scene('b'));
  const db = new DatabaseSync(filename, { readOnly: true });
  t.after(() => db.close());
  assert.ok(db.prepare('SELECT MAX(length(snapshot)) AS size FROM revisions').get().size < 250);
  const forged = scene('a');
  forged.files.a.dataURL = { sha256: files[0] };
  assert.throws(() => store.commit('a', { base: 2, actor: 'agent', value: forged }), { status: 400 });
  assert.equal(store.read('a').revision, 2);
  writeFileSync(path, 'different bytes');
  assert.throws(() => store.read('b'), /checksum/);
});

function legacy(filename, rows) {
  const db = new DatabaseSync(filename);
  db.exec('CREATE TABLE revisions(id TEXT, revision INTEGER, kind TEXT, actor TEXT, created TEXT, value TEXT, PRIMARY KEY(id,revision)) STRICT');
  const insert = db.prepare('INSERT INTO revisions VALUES (?,?,?,?,?,?)');
  for (const row of rows) insert.run(row.id, row.revision, row.kind, row.actor, row.created, JSON.stringify(row.value));
  db.close();
}

test('migration preserves content and attribution and runs only once', t => {
  const filename = workspace(t);
  const initial = { id: 'doc', actor: 'agent', kind: 'document', revision: 1, created: '2026-03-05', value: 'Original document' };
  const rows = [initial, { ...initial, actor: 'human', value: 'Original document!', revision: 2 },
    { ...initial, id: 'drawing', kind: 'canvas', value: scene('one') }];
  legacy(filename, rows);
  for (let pass = 0; pass < 2; pass++) {
    const store = openStore(filename);
    for (const row of rows) assert.deepEqual(store.read(row.id, row.revision), row);
    assert.equal(store.list().length, 2);
    assert.deepEqual(store.read('doc'), rows[1]);
    store.close();
  }
});

test('failed migration rolls back the old schema and all revisions', t => {
  const filename = workspace(t);
  const row = { id: 'doc', actor: 'agent', kind: 'document', revision: 1, created: '2026-03-05', value: 'Test' };
  legacy(filename, [row, { ...row, revision: 3 }]);
  assert.throws(() => openStore(filename), /Inconsistent history/);
  const db = new DatabaseSync(filename);
  t.after(() => db.close());
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 0);
  assert.deepEqual(db.prepare('SELECT value FROM revisions').all().map(r => r.value), ['"Test"', '"Test"']);
});
