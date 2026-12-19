import React, { createContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const Theme = createContext('dark');
const system = matchMedia('(prefers-color-scheme: dark)');

function preference() {
  try {
    const value = localStorage.getItem('theme');
    if (value === 'light' || value === 'dark') return value;
  } catch { /* Private browsing without local storage. */ }
  return 'system';
}

export function Workspace({ list, id, disabled, navigate, exportFile, children }) {
  const picker = useRef(null);
  const [choice, setChoice] = useState(preference);
  const [dark, setDark] = useState(system.matches);
  const theme = choice === 'system' ? (dark ? 'dark' : 'light') : choice;
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    function sync(e) { if (e.key === 'theme') setChoice(preference()); }
    function update() { setDark(system.matches); }
    window.addEventListener('storage', sync);
    system.addEventListener('change', update);
    return () => {
      window.removeEventListener('storage', sync);
      system.removeEventListener('change', update);
    };
  }, []);

  function changeTheme(next) {
    setChoice(next);
    try {
      if (next === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', next);
    } catch { /* Use the current tab only. */ }
  }

  return <Theme.Provider value={theme}>
    <main className="app">
      <header className="toolbar">
        <strong>Artifacts</strong>
        {list ? <>
          {list.length > 0 && <select aria-label="Artifact" value={id ?? ''} disabled={disabled}
            onChange={event => navigate({ id: event.target.value })}>
            {list.map(item => <option key={item.id} value={item.id}>{item.id} · {item.kind}</option>)}
          </select>}
          <button disabled={disabled} onClick={() => navigate({ kind: 'document' })}>+ Document</button>
          <button disabled={disabled} onClick={() => navigate({ kind: 'canvas' })}>+ Canvas</button>
          <input ref={picker} hidden type="file" accept=".md,.excalidraw" onChange={e => {
            if (e.target.files[0]) navigate({ file: e.target.files[0] });
            e.target.value = '';
          }}/>
          <button title="Import .md or .excalidraw" disabled={disabled} onClick={() => picker.current.click()}>Import</button>
          <select aria-label="Export" value="" disabled={!exportFile} onChange={e => exportFile(e.target.value === 'html')}>
            <option value="" disabled>Export</option>
            <option value="source">Source file</option>
            <option value="html">Interactive HTML</option>
          </select>
        </> : <span className="status">{id}</span>}
        <select className="theme" aria-label="Theme" title="Color theme" value={choice}
          onChange={event => changeTheme(event.target.value)}>
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </header>
      {children}
    </main>
  </Theme.Provider>;
}
