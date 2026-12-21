import React, { lazy, Suspense, useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Workspace } from './Workspace.jsx';
import { MAX_BYTES, client, createArtifact, formatArtifact, formatHTML, parseArtifact, validId } from '../exchange.js';
import './style.css';

window.EXCALIDRAW_ASSET_PATH = '/';
const Canvas = lazy(() => import('./Canvas.jsx'));
const Preview = lazy(() => import('./Preview.jsx'));

const request = client('human');

const tab = crypto.randomUUID();
let sequence = 0;

function Selection({ head, selection, setSelection, paused }) {
  const [state, setState] = useState('');
  useEffect(() => {
    if (!selection || paused) return;
    let active = true, sent = false;
    const path = '/' + head.id + '/selection';
    setState('Sharing…');
    const timer = setTimeout(async () => {
      sent = true;
      try {
        await request(path, { tab, seq: ++sequence, base: head.revision, ...selection });
        if (active) setState(selection.instruction ? 'Attached · ask in chat' : 'Shared locally');
      } catch {
        if (active) setState('Not shared');
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
      // Disconnect also removes this tab's selection on the server.
      if (sent) request(path, { tab, seq: ++sequence, target: null }).catch(() => {});
    };
  }, [selection, paused, head.id, head.revision]);

  if (!selection) return null;
  function attach() {
    const instruction = prompt('Add context for the agent. Ask it in chat to read your selection.', selection.instruction);
    if (instruction !== null) setSelection({ ...selection, instruction: instruction.trim() });
  }
  return <div className="selection" onMouseDown={event => event.preventDefault()}>
    <span role="status" title="Agents can read the selection with artifact selection">
      {paused ? 'Waiting for save' : state}
    </span>
    <button onClick={attach} title={selection.instruction || 'Attach a request to this selection'}>
      {selection.instruction ? 'Edit request' : 'Add request'}
    </button>
    <button onClick={() => setSelection(null)} aria-label="Stop sharing selection">×</button>
  </div>;
}

function Note({ mode, text, onEdit, onSelect }) {
  const preview = useDeferredValue(text);
  function pasteImage(event) {
    const file = event.clipboardData.files[0];
    if (!file?.type.startsWith('image/')) return;
    event.preventDefault();
    const input = event.currentTarget;
    const { selectionStart, selectionEnd, value } = input;
    const reader = new FileReader();
    reader.onload = () => {
      if (!input.isConnected || input.value !== value) return;
      const image = '![Image](' + reader.result + ')';
      const next = value.slice(0, selectionStart) + image + value.slice(selectionEnd);
      if (new Blob([JSON.stringify(next)]).size > MAX_BYTES - 256) {
        return alert('This image would exceed the 8 MiB save limit.');
      }
      onSelect(null);
      onEdit(next);
      requestAnimationFrame(() => {
        const end = selectionStart + image.length;
        if (input.value === next) input.setSelectionRange(end, end);
      });
    };
    reader.readAsDataURL(file);
  }
  function selectSource({ currentTarget: input }) {
    if (input.selectionStart === input.selectionEnd) return onSelect(null);
    // Textareas normalize CRLF to LF, but imported Markdown preserves original bytes.
    function raw(offset) {
      if (!text.includes('\r\n')) return offset;
      for (let i = 0; i < offset; i++) {
        if (text[i] === '\r' && text[i + 1] === '\n') { offset++; i++; }
      }
      return offset;
    }
    onSelect({ start: raw(input.selectionStart), end: raw(input.selectionEnd) });
  }
  function selectPreview({ currentTarget: article }) {
    const range = window.getSelection();
    const quote = range.toString();
    onSelect(quote && article.contains(range.anchorNode) && article.contains(range.focusNode) ? { quote } : null);
  }
  return <div className={'note ' + mode}>
    {mode !== 'preview' && <textarea aria-label="Document" value={text}
      placeholder="Write Markdown here. Try $x^2$ or $$E = mc^2$$."
      onPaste={pasteImage} onSelect={selectSource} onChange={e => { onSelect(null); onEdit(e.target.value); }} />}
    {mode !== 'write' && <article aria-label="Preview" onPointerUp={selectPreview} onKeyUp={selectPreview}>
      <Suspense fallback="Loading math…">
        <Preview text={preview} />
      </Suspense>
    </article>}
  </div>;
}

function App() {
  const [list, setList] = useState([]);
  const [online, setOnline] = useState(false);
  const [selected, setSelected] = useState(location.hash.slice(1));
  const [head, setHead] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [mode, setMode] = useState('split');
  const [selection, setSelection] = useState(null);
  function select(target) { setSelection(target && { target, instruction: '' }); }
  const running = useRef(null);
  const current = list.find(item => item.id === selected);
  const id = current?.id;
  const revision = current?.revision;
  const ready = head && head.id === id;
  const stale = draft && !saving && draft.base < revision;
  const blocked = !online || stale || leaving;

  useEffect(() => {
    const events = new EventSource('/api/events?tab=' + tab);
    events.onmessage = e => {
      const items = JSON.parse(e.data);
      setOnline(true);
      setList(items);
      setSelected(id => items.some(item => item.id === id) ? id : items[0]?.id ?? '');
    };
    events.onerror = () => setOnline(false);
    return () => events.close();
  }, []);

  // Ignore our own event while saving. Never replace the editor under a local draft.
  useEffect(() => {
    if (!id || draft || !online || (head?.id === id && head.revision >= revision)) return;
    let ignore = false;
    request('/' + id).then(row => {
      if (ignore) return;
      setSelection(null);
      setHead({ ...row, editorKey: id + ':' + row.revision });
    }).catch(e => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [id, revision, head, draft, online]);

  const save = useCallback(() => {
    if (running.current) return running.current;
    if (!draft || blocked) return Promise.resolve(!draft);
    setSaving(true);
    setSaveError('');
    running.current = request('/' + id, { base: draft.base, value: draft.value }).then(row => {
      // Keep the same editor mounted, including the caret, canvas viewport and undo stack.
      setHead(previous => ({ ...previous, ...row, value: draft.value }));
      // A newer keystroke or stroke during the request belongs to the next revision.
      setDraft(latest => latest === draft ? null : { ...latest, base: row.revision });
      return true;
    }).catch(e => {
      setSaveError(e.message);
      return false;
    }).finally(() => {
      running.current = null;
      setSaving(false);
    });
    return running.current;
  }, [id, draft, blocked]);

  useEffect(() => {
    if (!draft || blocked || saving || saveError) return;
    const wait = Math.min(550, Math.max(0, draft.since + 4000 - Date.now()));
    const timer = setTimeout(save, wait);
    function flush() { if (document.hidden) save(); }
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [draft, blocked, saving, saveError, save]);

  useEffect(() => {
    if (!draft) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [!!draft]);

  function edit(value) {
    setSaveError('');
    const now = Date.now();
    setDraft(previous => ({
      value, base: previous?.base ?? head.revision, since: previous?.since ?? now,
    }));
  }

  async function navigate({ id: next, kind, file, copy = false }) {
    setLeaving(true);
    setError('');
    try {
      let change;
      if (file || kind) {
        const suggestion = file?.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '').slice(0, 64);
        next = prompt('Artifact ID: lowercase letters, numbers, hyphens or underscores', suggestion ?? '');
        if (!next) return;
        if (!validId(next)) throw new Error('Invalid artifact ID');
        change = file ? parseArtifact(file.name, await file.arrayBuffer()) : { kind, value: copy ? draft.value : undefined };
      }
      if (!copy && !await save()) return;
      if (change) await request('/' + next, createArtifact(change));
      setDraft(null);
      setSaveError('');
      setSelection(null);
      setSelected(next);
      history.replaceState(null, '', '#' + next);
    } catch (e) { setError(e.message); }
    finally { setLeaving(false); }
  }

  async function exportFile(html) {
    try {
      const artifact = { ...head, value: draft?.value ?? head.value };
      const { filename, text } = html ? await formatHTML(artifact) : formatArtifact(artifact);
      const link = document.createElement('a');
      link.download = filename;
      link.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (e) { setError(e.message); }
  }

  function discard() {
    if (!confirm('Discard your local changes and load the saved revision?')) return;
    setDraft(null);
    setSaveError('');
    setHead(null);
  }

  const status = stale ? 'Conflict' : saveError ? 'Not saved' : !draft ? 'Saved' : !online ? 'Offline' : 'Saving…';
  return <Workspace list={list} id={id} disabled={blocked || saving} navigate={navigate}
    exportFile={ready ? exportFile : null}>
    {!online && <p className="notice" role="status">Connecting to the workspace…</p>}
    {error && <p className="notice" role="alert">{error}</p>}
    {online && !list.length && <p className="notice">Create a document or canvas to begin.</p>}
    {ready && <>
      <div className="controls">
        <span className="status" role="status"><b>{id}</b> · r{head.revision} · {status}</span>
        {selection && <Selection head={head} selection={selection} setSelection={setSelection} paused={!!draft || !online} />}
        {head.kind === 'document' && <div className="modes" role="group" aria-label="Note view">
          {['write', 'split', 'preview'].map(view => <button key={view}
            aria-pressed={mode === view} onClick={() => setMode(view)}>{view}</button>)}
        </div>}
      </div>
      {(stale || saveError) && <div className="notice" role="alert">
        {stale ? 'A newer revision exists (r' + revision + '). Your draft is intact.' : saveError}
        {!stale && <button disabled={blocked} onClick={save}>Retry</button>}
        <button disabled={!online || leaving} onClick={() => navigate({ kind: head.kind, copy: true })}>Save as a copy</button>
        <button disabled={leaving} onClick={discard}>Discard</button>
      </div>}
      <div className="editor" key={head.editorKey} inert={leaving ? '' : undefined}>
        {head.kind === 'document'
          ? <Note mode={mode} text={draft?.value ?? head.value} onEdit={edit} onSelect={select} />
          : <Suspense fallback={<p>Loading canvas…</p>}>
              <Canvas initialValue={head.value} onEdit={edit} onSelect={select} />
            </Suspense>}
      </div>
      {head.kind === 'document' && mode !== 'preview' &&
        <footer className="hint">Markdown · <code>$x^2$</code> inline · <code>$$E = mc^2$$</code> on its own line</footer>}
    </>}
  </Workspace>;
}

createRoot(document.getElementById('root')).render(<App />);
