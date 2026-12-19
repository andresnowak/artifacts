#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { client, createArtifact, formatArtifact, formatHTML, parseArtifact, validId } from '../exchange.js';

const [command, id, arg, ...args] = process.argv.slice(2);
const origin = 'http://127.0.0.1:' + (process.env.PORT ?? 4317);
const request = client(process.env.ARTIFACT_ACTOR || 'agent', origin);
const help = `artifact list
artifact create ID document|canvas
artifact read ID [REVISION]
artifact selection [ID]
artifact apply ID TOKEN 'replacement text'
artifact apply ID TOKEN --style '{"strokeColor":"#2563eb"}'
artifact import ID FILE [BASE]
artifact export ID FILE [REVISION]
artifact write ID BASE < notes.md
artifact scene ID BASE < scene.json
artifact replace ID BASE 'find' 'replacement'
artifact edit ID BASE < edits.json
artifact history ID

Use import with a .md or .excalidraw file. Omit BASE to create an artifact.
To update an artifact, set BASE to the revision you read.
Use the .html extension to export an offline viewer. Omit the extension
to export the source file. Export never overwrites an existing file.

Run selection to get the TOKEN for apply. Use --style for canvas colors.
Use write for plain text and scene for an Excalidraw scene in JSON.
For edit, supply a JSON array of {find,replace} pairs.
Set ARTIFACT_ACTOR to record a name with each edit.`;

async function main() {
  if (!command || ['help', '--help'].includes(command)) return console.log(help);
  if (command === 'list') return request('');
  if (command === 'selection' && !id) return request('?selection');
  if (!validId(id)) throw new Error('Expected a lowercase artifact ID');
  const path = '/' + id;
  const read = revision => request(path + (revision ? '?revision=' + Number(revision) : ''));
  if (command === 'read') return read(arg);
  if (command === 'import' || command === 'export') {
    if (!arg || args.length > 1) throw new Error(help);
    const [revision] = args;
    if (command === 'import') {
      const artifact = parseArtifact(arg, readFileSync(arg));
      return request(path, createArtifact(artifact, Number(revision ?? 0)));
    }
    const artifact = await read(revision);
    const { filename, text } = extname(arg).toLowerCase() === '.html'
      ? await formatHTML(artifact, origin) : formatArtifact(artifact);
    const extension = extname(filename);
    const file = extname(arg) ? arg : arg + extension;
    if (extname(file).toLowerCase() !== extension) throw new Error('Expected a ' + extension + ' file');
    writeFileSync(file, text, { flag: 'wx' });
    return { id, revision: artifact.revision, file };
  }
  if (command === 'history' || command === 'selection') return request(path + '/' + command);
  if (command === 'apply') {
    const style = args.length === 2 && args[0] === '--style';
    if (!arg || (!style && args.length !== 1)) throw new Error(help);
    return request(path + '/apply', { token: arg, value: style ? JSON.parse(args[1]) : args[0] });
  }
  if (command === 'create') return request(path, createArtifact({ kind: arg }));
  const base = Number(arg);
  if (command === 'replace') {
    const [find, replace] = args;
    return request(path, { base, edits: [{ find, replace }] });
  }
  if (command === 'write') return request(path, { base, value: readFileSync(0, 'utf8') });
  if (command === 'scene' || command === 'edit') {
    return request(path, { base, [command === 'scene' ? 'value' : 'edits']: JSON.parse(readFileSync(0, 'utf8')) });
  }
  throw new Error(help);
}

main().then(result => {
  if (result !== undefined) console.log(JSON.stringify(result));
}).catch(error => {
  console.error(error.cause?.code === 'ECONNREFUSED' ? 'Start the workspace with pnpm start' : error.message);
  process.exitCode = 1;
});
