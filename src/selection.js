import { randomUUID } from 'node:crypto';
import { MAX_BYTES } from '../exchange.js';
import { RequestError } from './store.js';

function valid(condition) {
  if (!condition) throw new RequestError(400, 'Invalid selection or edit');
}

// Resolve against the saved revision. A rendered quote can span Markdown
// formatting or occur twice; only expose an editable range for an exact match.
export function capture({ id, revision, kind, value }, { base, target, instruction }) {
  if (base !== revision) throw new RequestError(409, 'Selection revision changed');
  valid(target && (!instruction || (typeof instruction === 'string' && instruction.length <= 2000)));
  const selection = { id, revision, kind, token: randomUUID(), instruction: instruction || undefined };
  if (kind === 'document') {
    if (target.quote !== undefined) {
      const text = target.quote;
      valid(typeof text === 'string' && text.length > 0);
      const start = value.indexOf(text);
      if (start < 0 || start !== value.lastIndexOf(text)) return { ...selection, text, readOnly: true };
      return { ...selection, start, end: start + text.length, text };
    }
    const { start, end } = target;
    valid(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= value.length);
    return { ...selection, start, end, text: value.slice(start, end) };
  }

  valid(Array.isArray(target.ids) && target.ids.length);
  const live = new Map(value.elements.filter(el => !el.isDeleted).map(el => [el.id, el]));
  const elements = target.ids.map(id => {
    const el = live.get(id);
    valid(el);
    const { type, x, y, width, height, strokeColor, backgroundColor, opacity, text } = el;
    const label = el.boundElements?.find(child => child.type === 'text');
    return { id, type, x, y, width, height, strokeColor, backgroundColor, opacity,
      text: text ?? live.get(label?.id)?.text };
  });
  return { ...selection, elements };
}

export function applySelection(selection, head, { actor, value }) {
  if (!selection || selection.revision !== head.revision) {
    throw new RequestError(409, 'Selection expired. Read the selection again.');
  }
  const change = { actor, base: selection.revision };
  if (head.kind === 'document') {
    if (selection.readOnly) throw new RequestError(409, 'Select the exact Markdown in Write or Split to replace it');
    valid(typeof value === 'string');
    change.value = head.value.slice(0, selection.start) + value + head.value.slice(selection.end);
    valid(Buffer.byteLength(change.value) <= MAX_BYTES);
  } else {
    valid(value && typeof value === 'object' && Object.keys(value).length);
    for (const [key, color] of Object.entries(value)) {
      valid(['strokeColor', 'backgroundColor'].includes(key) && typeof color === 'string'
        && /^(transparent|#[0-9a-f]{6})$/i.test(color));
    }
    const ids = new Set(selection.elements.map(el => el.id));
    for (const el of head.value.elements) {
      if (ids.has(el.id)) Object.assign(el, value, {
        version: (el.version ?? 0) + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now(),
      });
    }
    change.value = head.value;
  }
  return change;
}
