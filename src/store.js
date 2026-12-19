import { isDeepStrictEqual } from 'node:util';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isDrawingElement, isScene, MAX_BYTES, validId } from '../exchange.js';
import { packScene, unpackScene } from './assets.js';

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(condition, message) {
  if (!condition) throw new RequestError(400, message);
}

function validateValue(kind, value) {
  if (kind === 'document') {
    check(typeof value === 'string', 'Expected document text');
  } else {
    check(kind === 'canvas', 'Expected document or canvas');
    check(isScene(value), 'Expected an Excalidraw scene with elements and files');
    check(Object.values(value.files).every(file => file?.dataURL == null || typeof file.dataURL === 'string'),
      'Invalid canvas file dataURL');
    check(value.elements.every(isDrawingElement), 'Embedded content is not supported on the canvas');
  }
}

function applyReplacements(text, edits) {
  check(typeof text === 'string' && Array.isArray(edits) && edits.length, 'Expected document replacements');
  for (const edit of edits) {
    check(typeof edit?.find === 'string' && edit.find && typeof edit.replace === 'string', 'Invalid replacement');
    const start = text.indexOf(edit.find);
    check(start !== -1 && start === text.lastIndexOf(edit.find), 'Each target must match exactly once');
    text = text.slice(0, start) + edit.replace + text.slice(start + edit.find.length);
    check(Buffer.byteLength(text) <= MAX_BYTES, 'Document too large');
  }
  return text;
}

// One splice of serialized JSON. Offsets count JS code units on both sides;
// JSON.stringify also preserves any partial surrogate at a splice boundary.
function encodeRevision(previous, next, revision) {
  if (revision === 1 || revision % 50 === 0) return [next, null];
  const limit = Math.min(previous.length, next.length);
  let start = 0;
  while (start < limit && previous[start] === next[start]) start++;
  let tail = 0;
  while (tail < limit - start && previous.at(-1 - tail) === next.at(-1 - tail)) tail++;
  const patch = JSON.stringify([start, previous.length - tail, next.slice(start, next.length - tail)]);
  return Buffer.byteLength(patch) < Buffer.byteLength(next) ? [null, patch] : [next, null];
}

function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function initialize(db, directory) {
  const { user_version: version } = db.prepare('PRAGMA user_version').get();
  if (version > 1) throw new Error('Unsupported workspace schema: ' + version);
  const migrate = !version && db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='revisions'").get();
  if (migrate) db.exec('ALTER TABLE revisions RENAME TO legacy_revisions');
  db.exec(`
    CREATE TABLE IF NOT EXISTS artifacts (
      id TEXT PRIMARY KEY, revision INTEGER NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS revisions (
      id TEXT NOT NULL REFERENCES artifacts(id), revision INTEGER NOT NULL,
      actor TEXT NOT NULL, created TEXT NOT NULL, snapshot TEXT, patch TEXT,
      PRIMARY KEY (id, revision), CHECK ((snapshot IS NULL) <> (patch IS NULL))
    ) STRICT;
    CREATE INDEX IF NOT EXISTS checkpoints ON revisions (id, revision) WHERE snapshot IS NOT NULL;
  `);

  const columns = 'a.id, r.revision, a.kind, r.actor, r.created';
  const heads = 'FROM artifacts a JOIN revisions r USING (id, revision)';
  const revisions = 'FROM revisions r JOIN artifacts a USING (id) WHERE r.id=?';
  const latest = db.prepare(`SELECT ${columns}, a.value ${heads} WHERE a.id=?`);
  const list = db.prepare(`SELECT ${columns} ${heads} ORDER BY a.id`);
  const history = db.prepare(`SELECT ${columns} ${revisions} ORDER BY r.revision DESC`);
  const chain = db.prepare(`SELECT ${columns}, r.snapshot, r.patch ${revisions}
    AND r.revision BETWEEN
      (SELECT MAX(revision) FROM revisions WHERE id=? AND revision<=? AND snapshot IS NOT NULL)
      AND ? ORDER BY r.revision`);
  const put = db.prepare(`INSERT INTO artifacts (id, revision, kind, value) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, value=excluded.value`);
  const append = db.prepare(`INSERT INTO revisions (id, revision, actor, created, snapshot, patch)
    VALUES (?, ?, ?, ?, ?, ?)`);

  function historical(id, revision) {
    let row, text;
    for (row of chain.iterate(id, id, revision, revision)) {
      if (row.snapshot !== null) text = row.snapshot;
      else {
        const [start, end, insert] = JSON.parse(row.patch);
        text = text.slice(0, start) + insert + text.slice(end);
      }
    }
    if (row?.revision !== revision) return;
    return { id, revision, kind: row.kind, actor: row.actor, created: row.created, value: text };
  }

  function read(id, revision) {
    const row = revision === undefined ? latest.get(id) : historical(id, revision);
    if (!row) throw new RequestError(404, 'Artifact or revision not found');
    const value = JSON.parse(row.value);
    return { ...row, value: directory && row.kind === 'canvas' ? unpackScene(directory, value) : value };
  }

  function persist(meta, value, previous) {
    const { id, kind, revision, actor, created } = meta;
    validateValue(kind, value);
    const text = JSON.stringify(directory && kind === 'canvas' ? packScene(directory, value) : value);
    const [snapshot, patch] = encodeRevision(previous, text, revision);
    put.run(id, revision, kind, text);
    append.run(id, revision, actor, created, snapshot, patch);
    return meta;
  }

  if (migrate) {
    const rows = db.prepare('SELECT * FROM legacy_revisions ORDER BY id, revision');
    for (const { value, ...meta } of rows.iterate()) {
      const current = latest.get(meta.id);
      if ((current?.revision ?? 0) + 1 !== meta.revision || (current && meta.kind !== current.kind)) {
        throw new Error('Inconsistent history: ' + meta.id);
      }
      const parsed = JSON.parse(value);
      persist(meta, parsed, current?.value);
      if (!isDeepStrictEqual(read(meta.id, meta.revision), { ...meta, value: parsed })) {
        throw new Error('Failed to verify revision: ' + meta.id + ':' + meta.revision);
      }
    }
    db.exec('DROP TABLE legacy_revisions');
  }
  if (!version) db.exec('PRAGMA user_version=1');

  function commit(id, change) {
    check(validId(id), 'Invalid artifact ID');
    const { base, actor, kind, value, edits } = change ?? {};
    check(Number.isSafeInteger(base) && base >= 0, 'Expected a base revision');
    check(typeof actor === 'string' && actor.trim() && actor.length <= 80, 'Expected an actor');
    check((value === undefined) !== (edits === undefined), 'Provide either value or edits');

    return transaction(db, () => {
      const current = latest.get(id);
      const head = current?.revision ?? 0;
      if (head !== base) throw new RequestError(409, `Conflict: ${id} is at r${head}, not r${base}`);
      const type = current?.kind ?? kind;
      check(!current || kind === undefined || kind === type, 'Cannot change artifact kind');
      const next = edits === undefined ? value : applyReplacements(current && JSON.parse(current.value), edits);
      return persist({ id, revision: head + 1, kind: type, actor, created: new Date().toISOString() },
        next, current?.value);
    });
  }

  return { read, commit, list: () => list.all(), history: id => history.all(id), close: () => db.close() };
}

export function openStore(filename) {
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    const directory = filename === ':memory:' ? null : join(dirname(filename), 'assets');
    return transaction(db, () => initialize(db, directory));
  } catch (error) {
    db.close();
    throw error;
  }
}
