import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { axes, stats, validData } from '../web/plot-data.js';

test('log axes are independent and do not replace categories with numeric indices', () => {
  const series = { first: [0, 10], second: [1, -1] };
  const categories = axes(['a', 'b'], series, true, true);
  assert.equal(categories.canX, false);
  assert.equal(categories.logX, false);
  assert.equal(categories.logY, true);
  assert.equal(categories.omitted, true);
  for (const x of [true, false]) for (const y of [true, false]) {
    const scale = axes(['1', '100'], series, x, y);
    assert.equal(scale.logX, x);
    assert.equal(scale.logY, y);
    assert.equal(scale.omitted, y);
  }
});

test('log choices cannot jointly hide every point in a filtered range', () => {
  const scale = axes([-1, 2], { rates: [10, 0] }, true, true);
  assert.equal(scale.logX, true);
  assert.equal(scale.canY, false);
  assert.equal(scale.logY, false);
  assert.equal(scale.omitted, true);
  const zero = axes([0], { rates: [0] }, true, true);
  assert.equal(zero.canX, false);
  assert.equal(zero.canY, false);
});

test('the sample dashboard uses aligned series for charts, metrics and tables', () => {
  const doc = readFileSync(new URL('../docs/serving-dashboard.md', import.meta.url), 'utf8');
  const spec = JSON.parse(doc.split('```dashboard')[1].split('```')[0]);
  assert.ok(validData(spec));
  assert.ok(!validData({ ...spec, labels: [1, 2] }));
  assert.ok(!validData({ labels: [1], series: { rate: [Infinity] } }));
  for (const tile of spec.rows.flat()) {
    for (const name of tile.columns ?? (tile.column ? [tile.column] : [])) {
      assert.ok(Object.hasOwn(spec.series, name));
    }
  }
  const rates = spec.series.Batched.slice(0, 3);
  assert.equal(stats.max(spec.series.Batched), 3072);
  assert.equal(stats.last(rates), 179);
  assert.equal(stats.min(rates), 45);
  assert.equal(stats.sum(rates), 312);
  assert.equal(stats.mean(rates), 104);
});
