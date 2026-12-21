import React, { memo } from 'react';
import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import ChartBlock from './Chart.jsx';
import Dashboard from './Dashboard.jsx';
import Mermaid from './Mermaid.jsx';
import { imageTags, Picture, previewURL } from './Images.jsx';
import math from 'remark-math';
import katex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// remark-math treats single-line $$...$$ as inline. On its own line, display it.
function displayEquations() {
  return (tree, file) => {
    for (const block of tree.children) {
      if (block.type !== 'paragraph' || block.children.length !== 1) continue;
      const node = block.children[0];
      if (node.type !== 'inlineMath' || !file.value.startsWith('$$', node.position.start.offset)) continue;
      node.data.hProperties.className = ['math-display'];
    }
  };
}

const Visual = memo(function Visual({ kind, source }) {
  let spec;
  try { spec = JSON.parse(source); }
  catch { return <aside className="chart">Incomplete {kind}. Check the JSON in Write or Split.</aside>; }
  if (kind === 'dashboard') return <Dashboard key={source} spec={spec} />;
  return <ChartBlock key={source} type={spec?.type} title={spec?.title} labels={spec?.labels}
    series={spec?.series} xLabel={spec?.xLabel} yLabel={spec?.yLabel} logX={spec?.logX} logY={spec?.logY} />;
});

function CodeBlock({ node, children }) {
  const code = node.children[0];
  if (code?.properties?.className?.some(name => name.toLowerCase() === 'language-mermaid')) {
    return <Mermaid source={code.children[0]?.value ?? ''} />;
  }
  const kind = ['chart', 'dashboard'].find(name => code?.properties?.className?.includes('language-' + name));
  if (kind) return <Visual kind={kind} source={code.children[0]?.value ?? ''} />;
  return <pre>{children}</pre>;
}

const remarkPlugins = [math, displayEquations, gfm];
const rehypePlugins = [imageTags, [katex, { trust: false, maxSize: 20 }]];

export default memo(function Preview({ text }) {
  return <Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins}
    skipHtml urlTransform={previewURL} components={{
      pre: CodeBlock,
      table: ({ children }) => <div className="table-wrap"><table>{children}</table></div>,
      img: Picture,
      a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
    }}>{text}</Markdown>;
});
