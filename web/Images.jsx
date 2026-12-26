import React, { useState } from 'react';
import { defaultUrlTransform } from 'react-markdown';

const embedded = /^data:image\/(?:png|jpeg|gif|webp|avif|svg\+xml)[;,]/i;

export function previewURL(url, key) {
  return key === 'src' && embedded.test(url) ? url : defaultUrlTransform(url);
}

export function Picture({ src, alt, title, width, height }) {
  const [allowed, allow] = useState(null);
  const [failed, fail] = useState(null);
  const label = alt || 'Image';
  if (!src || failed === src) return <span>{label} (image unavailable)</span>;
  if (!embedded.test(src)) {
    if (document.getElementById('data') || !/^https?:\/\//i.test(src) || !URL.canParse(src)) {
      return <span>{label} (paste the image into the document to embed it)</span>;
    }
    if (allowed !== src) return <button className="load-image" onClick={() => allow(src)}>
      Load {label} from {new URL(src).host}
    </button>;
  }
  return <img className="note-image" src={src} alt={alt ?? ''} title={title} width={width} height={height}
    referrerPolicy="no-referrer" onError={() => fail(src)} />;
}
