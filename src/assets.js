import { hash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Blobs are immutable and published before the database refers to them. If the
// transaction rolls back, an unreferenced file is harmless and reusable.
function publish(directory, bytes) {
  const sha256 = hash('sha256', bytes);
  const target = join(directory, sha256);
  if (!existsSync(target)) {
    mkdirSync(directory, { recursive: true });
    const temp = join(directory, '.' + randomUUID());
    try {
      writeFileSync(temp, bytes, { flag: 'wx', flush: true });
      renameSync(temp, target);
    } finally {
      rmSync(temp, { force: true });
    }
  }
  return sha256;
}

function mapFiles(scene, convert) {
  return { ...scene, files: Object.fromEntries(Object.entries(scene.files).map(([id, file]) =>
    [id, file?.dataURL == null ? file : { ...file, dataURL: convert(file.dataURL) }]
  )) };
}

export function packScene(directory, scene) {
  return mapFiles(scene, url => {
    const comma = url.indexOf(',');
    const prefix = url.slice(0, comma + 1);
    if (!prefix.startsWith('data:') || !prefix.endsWith(';base64,')) return url;
    const encoded = url.slice(comma + 1);
    const bytes = Buffer.from(encoded, 'base64');
    // Keep noncanonical input verbatim so old revisions round-trip exactly.
    if (bytes.toString('base64') !== encoded) return url;
    return { prefix, sha256: publish(directory, bytes) };
  });
}

export function unpackScene(directory, scene) {
  return mapFiles(scene, ref => {
    if (typeof ref === 'string') return ref;
    if (!/^[0-9a-f]{64}$/.test(ref.sha256)) throw new Error('Invalid asset reference');
    const bytes = readFileSync(join(directory, ref.sha256));
    if (hash('sha256', bytes) !== ref.sha256) throw new Error('Asset checksum mismatch: ' + ref.sha256);
    return ref.prefix + bytes.toString('base64');
  });
}
