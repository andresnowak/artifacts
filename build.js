import { build } from 'vite';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

await build({ root: 'web' });
cpSync('node_modules/mermaid/dist/mermaid.min.js', 'web/dist/mermaid.min.js');
const excalidraw = 'node_modules/@excalidraw/excalidraw/dist/prod/';
cpSync(excalidraw + 'fonts', 'web/dist/fonts', { recursive: true });

// Library builds inline CSS assets. Excalidraw also loads fonts by filename from JS.
for (const [kind, view] of Object.entries({ document: 'Preview', canvas: 'Canvas' })) {
  const [bundle] = await build({
    logLevel: 'error',
    define: { 'process.env.NODE_ENV': '"production"' },
    resolve: { alias: { '#view': resolve('web/' + view + '.jsx') } },
    build: { write: false, lib: { entry: 'web/viewer.jsx', name: 'Viewer', formats: ['iife'] } },
  });
  const css = bundle.output.find(item => item.fileName.endsWith('.css')).source;
  const script = bundle.output.find(item => item.isEntry).code
    .replaceAll(/\.\/fonts\/[\w/.-]+\.woff2/g, file =>
      'data:font/woff2;family=' + file.split('/')[2] + ';base64,' + readFileSync(excalidraw + file).toString('base64'))
    .replaceAll(/<\/script/gi, '<\\/script');
  writeFileSync('web/dist/viewer-' + kind + '.html', `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src data:; base-uri 'none'; form-action 'none'">
<title>Artifact</title><style>${css}</style>
<div id="root"></div><noscript>Enable JavaScript to view this interactive artifact.</noscript>
<!--DIAGRAMS--><script id="data" type="application/json">ARTIFACT_DATA</script>
<script>${script}</script></html>`);
}
