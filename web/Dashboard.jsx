import React, { useState } from 'react';
import ChartBlock, { DataTable } from './Chart.jsx';
import { stats, validData } from './plot-data.js';

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });

function Tile({ tile, data }) {
  const { type, title, columns, column, unit = '', stat = 'last', goal, yLabel } = tile ?? {};
  const { labels, series, xLabel } = data;
  const error = <div className="chart">Check the tile type, title and column names.</div>;
  if (typeof title !== 'string') return error;
  if (type === 'metric' || type === 'progress') {
    if (typeof column !== 'string' || !Object.hasOwn(series, column) || typeof unit !== 'string' ||
        typeof stat !== 'string' || !Object.hasOwn(stats, stat)) return error;
    const value = stats[stat](series[column]);
    if (type === 'progress' && !(Number.isFinite(goal) && goal > 0)) return error;
    return <div className="chart metric">
      <span>{title}</span>
      <strong>{number.format(value)}{unit}</strong>
      {type === 'progress' && <progress aria-label={title} value={value} max={goal} />}
    </div>;
  }

  const names = columns ?? Object.keys(series);
  if (!Array.isArray(names) || !names.length || !names.every(name =>
    typeof name === 'string' && Object.hasOwn(series, name))) return error;
  const subset = Object.fromEntries(names.map(name => [name, series[name]]));
  if (type === 'table') return <figure className="chart">
    <figcaption>{title}</figcaption>
    <DataTable labels={labels} series={subset} xLabel={xLabel} />
  </figure>;
  return <ChartBlock type={type} title={title} labels={labels} series={subset}
    xLabel={xLabel} yLabel={yLabel} logX={tile.logX} logY={tile.logY} />;
}

function Grid({ labels, series, xLabel = 'Label', rows }) {
  const last = labels.length - 1;
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(last);
  const slice = values => values.slice(from, to + 1);
  const data = {
    xLabel, labels: slice(labels),
    series: Object.fromEntries(Object.entries(series).map(([name, values]) => [name, slice(values)])),
  };

  return <section className="dashboard">
    <div className="range">
      <strong>{xLabel}</strong>
      <select aria-label="From" value={from} onChange={e => setFrom(Number(e.target.value))}>
        {labels.map((label, i) => <option key={i} value={i} disabled={i > to}>{label}</option>)}
      </select>
      to
      <select aria-label="To" value={to} onChange={e => setTo(Number(e.target.value))}>
        {labels.map((label, i) => <option key={i} value={i} disabled={i < from}>{label}</option>)}
      </select>
      <button onClick={() => { setFrom(0); setTo(last); }}>All</button>
    </div>
    {rows.map((row, i) => <div className="dashboard-row" key={i}>
      {row.map((tile, j) => <Tile key={j} tile={tile} data={data} />)}
    </div>)}
  </section>;
}

export default function Dashboard({ spec }) {
  if (!spec || !validData(spec) || (spec.xLabel !== undefined && typeof spec.xLabel !== 'string') ||
      !Array.isArray(spec.rows) || !spec.rows.length || !spec.rows.every(row => Array.isArray(row) && row.length)) {
    return <aside className="chart">A dashboard needs labels, numeric series and rows of tiles.</aside>;
  }
  return <Grid labels={spec.labels} series={spec.series} xLabel={spec.xLabel} rows={spec.rows} />;
}
