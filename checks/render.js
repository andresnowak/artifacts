import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { client, createArtifact, formatHTML } from '../exchange.js';
import { createWorkspace } from '../src/server.js';

// Mix prose, nested blocks, markup and fences. Keep failures reproducible.
let seed = 417;
const pick = choices => choices[(seed = seed * 16807 % 2147483647) % choices.length];
const cases = Array.from({ length: 250 }, (_, i) => [
  `#### Example ${i}`,
  pick(['- ', '', '> ', '## ', '1. ']) +
    pick(['$x$', '$$y$$', '`a`', '[a](b)', '![im](x)', '<br>', '**test**', '_b_', '<sub>2</sub>', '~~strike~~', 'x'.repeat(120)]) +
    pick(['\ntext', '  \nline', '\n', ' $x$', ' *ok*', '\n\n```js\nfoo\n```']),
].join('\n\n'));
const value = [
  'From $5 to $10 today', 'a  \nb', '<div>Visible<br>text</div>',
  '<details><summary>More</summary>Contents</details>',
  '<table><tr><td>Entry</td></tr></table>',
  '<picture><source srcset="https://example.org/test"><img src="https://example.org/test"></picture>',
  '<img alt="dot" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">',
  '- $$x^2$$', '> $$a$$', `Long $\\text{${'word'.repeat(35)}}$`, `$$${'x+'.repeat(60)}y$$`,
  '```Chart\n{"type":"line","title":"Plot","labels":[1,2],"series":{"x":[2,4]}}\n```',
  '```mermaid\ngraph LR\n A-->B\n```', ...cases, '#### End',
].join('\n\n');

const browser = await chromium.launch();
const dir = mkdtempSync(join(tmpdir(), 'artifact-render-'));
const server = createWorkspace(':memory:');
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const request = client('check', origin);
  await request('/check', createArtifact({ kind: 'document', value }));
  const doc = await request('/check');
  const file = join(dir, 'check.html');
  writeFileSync(file, (await formatHTML(doc, origin)).text);
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**', route => { errors.push(route.request().url()); return route.abort(); });
  for (const url of [origin + '/#check', pathToFileURL(file).href]) {
    await page.goto(url);
    if (url.startsWith(origin)) await page.getByRole('button', { name: 'Preview' }).click();
    await page.waitForFunction(() => document.querySelector('.diagram img')?.naturalWidth, null, { timeout: 8000 });
    const article = page.locator('article');
    assert.equal(await article.locator('h4').count(), cases.length + 1);
    assert.equal(await article.locator('p').first().innerText(), 'From $5 to $10 today');
    assert.equal(await article.locator('p').nth(1).innerText(), 'a\nb');
    assert.equal(await article.locator('div:has(> br)').first().innerText(), 'Visible\ntext');
    assert.equal(await article.locator('summary').first().innerText(), 'More');
    assert.equal(await article.locator('td').first().innerText(), 'Entry');
    assert.equal(await article.locator('img.note-image').evaluate(img => img.naturalWidth), 1);
    assert.equal(await article.locator('canvas').count(), 1);
    for (const parent of ['ul', 'blockquote']) {
      assert.equal(await article.locator(parent).first().locator('.katex-display').count(), 1);
    }
    for (const width of [360, 818, 1280]) {
      await page.setViewportSize({ width, height: 946 });
      await page.evaluate(() => document.fonts.ready);
      // Chart.js resizes its canvas asynchronously after the viewport changes.
      await page.waitForFunction(() => {
        const plot = document.querySelector('.plot');
        return plot.querySelector('canvas').clientWidth <= plot.clientWidth;
      }, null, { timeout: 3000 });
      assert.equal(await article.evaluate(el => el.scrollWidth - el.clientWidth), 0, `${url} at ${width}px`);
    }
    assert.deepEqual(errors, []);
    console.log(`Passed ${url}`);
  }
} finally {
  await browser.close();
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
