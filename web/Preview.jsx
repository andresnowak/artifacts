import React, { memo } from 'react';
import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import ChartBlock from './Chart.jsx';
import Dashboard from './Dashboard.jsx';
import Mermaid from './Mermaid.jsx';
import { Picture, previewURL } from './Images.jsx';
import { visit } from 'unist-util-visit';
import raw from 'rehype-raw';
import sanitize, { defaultSchema } from 'rehype-sanitize';
import math from 'remark-math';
import katex from 'rehype-katex';
import 'katex/dist/katex.min.css';

function equations() {
  return (tree, file) => visit(tree, 'inlineMath', (node, index, parent) => {
    const { start, end } = node.position;
    const source = file.value.slice(start.offset, end.offset);
    // A second price is not the closing delimiter of an equation.
    if (/^\$\d[\d,.]*\s[^$]*\$$/.test(source) && /^\d/.test(file.value[end.offset])) {
      parent.children[index] = { type: 'text', value: source };
    } else if (parent.type === 'paragraph' && parent.children.length === 1 && source.startsWith('$$')) {
      node.data.hProperties.className = ['math-display'];
    }
  });
}

// Parse HTML before sanitizing, and typeset only after sanitizing. Picture is
// the only image loader: never allow <source srcset> to bypass its consent UI.
const html = {
  ...defaultSchema,
  tagNames: defaultSchema.tagNames.filter(tag => tag !== 'source' && tag !== 'picture'),
  strip: ['script', 'style'],
  attributes: { ...defaultSchema.attributes, code: [['className', /^language-./, 'math-inline', 'math-display']] },
  protocols: { ...defaultSchema.protocols, src: ['http', 'https', 'data'] },
};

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
  const kind = code?.properties?.className?.find(name => /^language-(mermaid|chart|dashboard)$/i.test(name));
  if (kind) {
    const source = code.children[0]?.value ?? '';
    const language = kind.slice('language-'.length).toLowerCase();
    return language === 'mermaid' ? <Mermaid source={source} /> : <Visual kind={language} source={source} />;
  }
  return <pre>{children}</pre>;
}

const remarkPlugins = [math, equations, gfm];
const rehypePlugins = [raw, [sanitize, html], [katex, { trust: false, maxSize: 20 }]];

export default memo(function Preview({ text }) {
  return <Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins}
    urlTransform={previewURL} components={{
      pre: CodeBlock,
      table: ({ children }) => <div className="table-wrap"><table>{children}</table></div>,
      img: Picture,
      a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
    }}>{text}</Markdown>;
});
