export const MAX_BYTES = 8 * 1024 * 1024;
export const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(id);
export const isDrawingElement = el => el.type !== 'iframe' && el.type !== 'embeddable';

export function isScene(value) {
  return Array.isArray(value?.elements) && isObject(value.files) &&
    value.elements.every(e => typeof e?.id === 'string' && typeof e.type === 'string');
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function scene(value) {
  const { elements, appState = {}, files = {} } = value ?? {};
  if ((value?.type !== undefined && value.type !== 'excalidraw') ||
      !isObject(appState) || !isScene({ elements, files })) {
    throw new Error('Expected an Excalidraw scene');
  }
  if (Object.values(files).some(file => typeof file?.dataURL !== 'string' || !/^data:image\//i.test(file.dataURL)) ||
      elements.some(e => e.type === 'image' && !e.isDeleted && !Object.hasOwn(files, e.fileId))) {
    throw new Error('Expected a self-contained scene with embedded images');
  }
  return { elements, appState, files };
}

export function parseArtifact(filename, input) {
  if (input.byteLength > MAX_BYTES) throw new Error('File exceeds 8 MiB');
  const text = typeof input === 'string' ? input :
    new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(input);
  if (/\.md$/i.test(filename)) return { kind: 'document', value: text };
  if (!/\.excalidraw$/i.test(filename)) throw new Error('Expected a .md or .excalidraw file');
  return { kind: 'canvas', value: scene(JSON.parse(text.replace(/^\uFEFF/, ''))) };
}

export function createArtifact({ kind, value = kind === 'canvas' ? { elements: [], files: {} } : '' }, base = 0) {
  return { base, kind, value };
}

export function client(actor, origin = '') {
  return async (path, change) => {
    const response = await fetch(origin + '/api/artifacts' + path, change && {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actor, ...change }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
  };
}

export async function formatHTML({ id, kind, value }, origin = '') {
  if (kind === 'canvas') {
    const elements = value.elements.filter(el => !el.isDeleted && isDrawingElement(el));
    const files = Object.fromEntries(elements.filter(el => el.type === 'image').map(el => [el.fileId, value.files[el.fileId]]));
    value = scene({ elements, files, appState: { viewBackgroundColor: value.appState?.viewBackgroundColor } });
  }
  const response = await fetch(origin + '/viewer-' + kind + '.html');
  if (!response.ok) throw new Error('Missing HTML viewer. Run pnpm build first.');
  let template = await response.text();
  // Excalidraw ships 16 MiB of fallback font data for East Asian text.
  if (kind === 'canvas' && !value.elements.some(el => /[^\u0000-\u2dff]/u.test(el.text ?? el.name ?? ''))) {
    template = template.replaceAll(/data:font\/woff2;family=Xiaolai;base64,[\w+/=]+/g, 'local:');
  }
  // Keep the diagram engine out of ordinary document exports.
  if (kind === 'document' && /(?:`{3,}|~{3,})[ \t]*mermaid\b/i.test(value)) {
    const engine = await fetch(origin + '/mermaid.min.js');
    if (!engine.ok) throw new Error('Missing Mermaid renderer. Run pnpm build first.');
    const code = (await engine.text()).replaceAll(/<\/script/gi, '<\\/script');
    template = template.replace('<!--DIAGRAMS-->', () => '<script type="text/plain" id="mermaid-source">' + code + '</script>');
  }
  // Only the selected content goes into the inert JSON block, never a script or the workspace.
  const data = JSON.stringify({ id, kind, value }).replaceAll('<', '\\u003c');
  return { filename: id + '.html', text: template.replace('ARTIFACT_DATA', () => data) };
}

export function formatArtifact({ id, kind, value }) {
  if (kind === 'document') return { filename: id + '.md', text: value };
  if (kind !== 'canvas') throw new Error('Expected a document or canvas');
  const data = { type: 'excalidraw', version: 2, source: 'artifacts', ...scene(value) };
  return { filename: id + '.excalidraw', text: JSON.stringify(data, null, 2) + '\n' };
}
