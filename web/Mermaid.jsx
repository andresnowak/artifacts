import React, { memo, useContext, useEffect, useState } from 'react';
import { Theme } from './Workspace.jsx';

// Keep Mermaid's temporary DOM and diagram-specific styles outside the editor.
// The frame has no access to the workspace, storage, or network.
let renderer;
async function createRenderer() {
  const embedded = document.getElementById('mermaid-source');
  let code = embedded?.textContent;
  if (!code) {
    const response = await fetch('/mermaid.min.js');
    if (!response.ok) throw new Error('Mermaid is unavailable. Rebuild the app.');
    code = await response.text();
  }
  const frame = document.createElement('iframe');
  frame.sandbox = 'allow-scripts';
  frame.tabIndex = -1;
  frame.title = 'Diagram renderer';
  frame.style.cssText = 'position:fixed;left:-10000px;width:1600px;visibility:hidden';
  const loaded = new Promise(resolve => { frame.onload = resolve; });
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
    <script>${code}
    </script><script>
    let queue = Promise.resolve();
    onmessage = ({data, ports, source}) => {
      if (source !== parent || !ports[0]) return;
      queue = queue.then(async () => {
        try {
          mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: data.theme,
            suppressErrorRendering: true, flowchart: { htmlLabels: false } });
          const { svg } = await mermaid.render('diagram', data.source);
          ports[0].postMessage({ svg });
        } catch (error) {
          ports[0].postMessage({ error: String(error.message || error).slice(0, 400) });
        }
      });
    };
    </script>`;
  document.body.append(frame);
  await loaded;
  return frame.contentWindow;
}

export default memo(function Mermaid({ source }) {
  const theme = useContext(Theme);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = event => setResult(event.data);
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const frame = await (renderer ??= createRenderer());
        if (active) frame.postMessage({ source, theme: theme === 'dark' ? 'dark' : 'default' }, '*', [port2]);
      } catch (error) {
        renderer = null;
        if (active) setResult({ error: error.message });
      }
    }, 160);
    return () => { active = false; clearTimeout(timer); port1.close(); };
  }, [source, theme]);

  if (!result) return <aside className="chart">Rendering diagram…</aside>;
  if (result.error) return <pre role="status">Mermaid: {result.error}</pre>;
  return <figure className="diagram">
    <img alt="Mermaid diagram" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(result.svg)} />
    <details><summary>Diagram source</summary><pre>{source}</pre></details>
  </figure>;
});
