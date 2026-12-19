export function validData({ labels, series }) {
  return Array.isArray(labels) && labels.length > 0 && labels.length <= 1000 &&
    labels.every(x => typeof x === 'string' || Number.isFinite(x)) &&
    series && typeof series === 'object' && !Array.isArray(series) && Object.keys(series).length > 0 &&
    Object.values(series).every(row =>
      Array.isArray(row) && row.length === labels.length && row.every(Number.isFinite));
}

export function axes(labels, series, wantX, wantY) {
  const numeric = labels.every(x => String(x).trim() && Number.isFinite(Number(x)));
  const rows = Object.values(series);
  const positiveX = numeric && labels.some(x => x > 0);
  const positiveY = rows.some(row => row.some(y => y > 0));
  const both = numeric && rows.some(row => row.some((y, i) => y > 0 && labels[i] > 0));
  // A range filter can temporarily leave no plottable points on a log axis.
  const logX = wantX && positiveX;
  const logY = wantY && (logX ? both : positiveY);
  const omitted = (logX && labels.some(x => x <= 0)) || (logY && rows.some(row => row.some(y => y <= 0)));
  return { numeric, logX, logY, omitted, canX: logY ? both : positiveX, canY: logX ? both : positiveY };
}

export const stats = {
  last: values => values.at(-1),
  min: values => Math.min(...values),
  max: values => Math.max(...values),
  sum: values => values.reduce((sum, value) => sum + value, 0),
  mean: values => stats.sum(values) / values.length,
};
