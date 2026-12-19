import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import sirv from 'sirv';
import { MAX_BYTES } from '../exchange.js';
import { openStore, RequestError } from './store.js';
import { applySelection, capture } from './selection.js';

async function body(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Expected application/json');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new RequestError(413, 'Request exceeds 8 MiB');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new RequestError(400, 'Invalid JSON');
  }
}

export function createWorkspace(filename) {
  const store = openStore(filename);
  const assets = sirv(resolve(import.meta.dirname, '../web/dist'), { dev: true });
  // A selection belongs to a live editor tab, not the artifact's history.
  const listeners = new Map();
  const selections = () => Array.from(listeners.values(), peer => peer.selection).filter(Boolean);
  const snapshot = () => 'data: ' + JSON.stringify(store.list()) + '\n\n';

  const server = createServer(async (req, res) => {
    function json(status, value) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    }

    try {
      const { host, origin } = req.headers;
      if (!['localhost', '127.0.0.1'].some(name => host === name + ':' + req.socket.localPort)
          || (origin && origin !== 'http://' + host)) {
        throw new RequestError(403, 'Local workspace only');
      }
      const url = new URL(req.url, 'http://' + host);
      if (req.method === 'GET' && url.pathname === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
        res.write(snapshot());
        const tab = url.searchParams.get('tab') || Symbol();
        listeners.set(tab, { res, seq: 0 });
        res.on('close', () => {
          if (listeners.get(tab)?.res === res) listeners.delete(tab);
        });
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/artifacts') {
        return json(200, url.searchParams.has('selection') ? selections() : store.list());
      }
      const route = /^\/api\/artifacts\/([a-z0-9_-]+)(?:\/(history|selection|apply))?$/.exec(url.pathname);
      if (route) {
        const [, id, action] = route;
        if (req.method === 'GET' && action !== 'apply') {
          if (action === 'history') return json(200, store.history(id));
          if (action === 'selection') return json(200, selections().filter(item => item.id === id));
          const rev = url.searchParams.get('revision');
          return json(200, store.read(id, rev === null ? undefined : Number(rev)));
        }
        if (req.method === 'POST' && action !== 'history') {
          const data = await body(req);
          if (action === 'selection') {
            const peer = listeners.get(data?.tab);
            if (!peer || !Number.isSafeInteger(data.seq) || data.seq <= peer.seq) {
              throw new RequestError(409, 'Editor tab or selection expired');
            }
            peer.seq = data.seq;
            peer.selection = null;
            if (data.target) peer.selection = capture(store.read(id), data);
            return json(200, { token: peer.selection?.token });
          }
          const change = action === 'apply'
            ? applySelection(selections().find(s => s.id === id && s.token === data?.token), store.read(id), data ?? {})
            : data;
          const result = store.commit(id, change);
          const message = snapshot();
          for (const peer of listeners.values()) {
            if (peer.selection?.id === id) peer.selection = null;
            peer.res.write(message);
          }
          return json(200, result);
        }
      }
      if (url.pathname.startsWith('/api/') || req.method !== 'GET') throw new RequestError(404, 'Unknown endpoint');
      assets(req, res);
    } catch (error) {
      if (error instanceof RequestError) return json(error.status, { error: error.message });
      console.error(error);
      json(500, { error: 'Internal error' });
    }
  });
  server.once('close', store.close);
  return server;
}

if (import.meta.main) {
  const dir = resolve(process.env.ARTIFACT_WORKSPACE || '.', '.artifacts');
  mkdirSync(dir, { recursive: true });
  const filename = resolve(dir, 'workspace.db');
  const server = createWorkspace(filename);
  server.listen(Number(process.env.PORT ?? 4317), '127.0.0.1', () => {
    console.log(`Artifacts: http://127.0.0.1:${server.address().port} · ${filename}`);
  });
}
