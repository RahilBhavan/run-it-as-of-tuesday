import { fingerprint, resolve } from './store.mjs';

export const ORDERS = Object.freeze({
  evidence: ['corrections', 'late', 'metric', 'model'],
  scoring: ['metric', 'model', 'corrections', 'late'],
});

const changes = {
  corrections: 'Correct labels',
  late: 'Admit late records',
  metric: 'Change the metric',
  model: 'Replace predictions',
};

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function fraction(n, d) {
  const divisor = gcd(Math.abs(n), d);
  return { n: n / divisor, d: d / divisor };
}

function subtract(after, before) {
  return fraction(after.n * before.d - before.n * after.d, after.d * before.d);
}

function metricScore(metric, { tp, tn, fp, fn }) {
  if (metric.rule === 'accuracy/v1') return fraction(tp + tn, tp + tn + fp + fn);
  const positive = tp + fn;
  const negative = tn + fp;
  if (!positive || !negative) throw new Error('Balanced accuracy requires both label classes');
  return fraction(tp * negative + tn * positive, 2 * positive * negative);
}

function readRun(store, ref) {
  const manifest = resolve(store, ref, 'run/v1');
  const metric = resolve(store, manifest.metric, 'metric/v1');
  if (!['accuracy/v1', 'balanced-accuracy/v1'].includes(metric.rule) ||
      !Number.isInteger(metric.threshold) || metric.threshold < 0 || metric.threshold > 100) {
    throw new Error('Unsupported metric definition at ' + manifest.metric);
  }
  const rows = new Map();
  if (!manifest.rows.length) throw new Error('Cannot replay an empty run');
  for (const row of manifest.rows) {
    if (rows.has(row.id)) throw new Error('Duplicate scenario ' + row.id);
    rows.set(row.id, row);
  }
  return { manifest, rows, metric, ref };
}

export function scoreRows(store, rows, metric, cache = new Map()) {
  const counts = { tp: 0, tn: 0, fp: 0, fn: 0 };
  let reused = 0;
  const details = [];
  for (const row of [...rows.values()].sort((left, right) => left.id < right.id ? -1 : Number(left.id > right.id))) {
    const key = [row.id, row.label, row.prediction, metric.threshold].join('|');
    let contribution = cache.get(key);
    if (contribution) {
      reused++;
    } else {
      const label = resolve(store, row.label, 'label/v1');
      const prediction = resolve(store, row.prediction, 'prediction/v1');
      if (label.id !== row.id || prediction.id !== row.id) {
        throw new Error('Object scenario mismatch for ' + row.id);
      }
      if (typeof label.value !== 'boolean' || !Number.isInteger(prediction.score) ||
          prediction.score < 0 || prediction.score > 100) {
        throw new Error('Invalid label or prediction for ' + row.id);
      }
      const predicted = prediction.score >= metric.threshold;
      const bucket = label.value ? (predicted ? 'tp' : 'fn') : (predicted ? 'fp' : 'tn');
      contribution = { actual: label.value, predicted, confidence: prediction.score, bucket };
      cache.set(key, contribution);
    }
    counts[contribution.bucket]++;
    details.push({ ...row, ...contribution, correct: contribution.actual === contribution.predicted });
  }
  return { score: metricScore(metric, counts), counts, details, reused };
}

export function replay(store, ref) {
  const run = readRun(store, ref);
  const result = scoreRows(store, run.rows, run.metric);
  return {
    ref, time: run.manifest.time, metricRef: run.manifest.metric,
    rule: run.metric.rule, threshold: run.metric.threshold, ...result,
  };
}

export function compare(fixture, orderName = 'evidence', incremental = true) {
  if (!Object.hasOwn(ORDERS, orderName)) throw new Error('Unknown bridge order: ' + orderName);
  const { store, original, latest, backfill } = fixture;
  const before = readRun(store, original);
  const after = readRun(store, latest);
  const cache = new Map();
  const rows = new Map(before.rows);
  for (const id of before.rows.keys()) {
    if (!after.rows.has(id)) throw new Error('Removed records require a different bridge: ' + id);
  }
  let metric = before.metric;
  let activeMetricRef = before.manifest.metric;
  const states = [];
  const historicalPredictions = [];
  const capture = (key, label, touched = []) => {
    const result = scoreRows(store, rows, metric, incremental ? cache : new Map());
    const previous = states.at(-1);
    states.push({
      key, label, rule: metric.rule, threshold: metric.threshold, metricRef: activeMetricRef, touched,
      delta: previous ? subtract(result.score, previous.score) : fraction(0, 1),
      ...result,
    });
  };
  capture('published', 'Published run');
  for (const key of ORDERS[orderName]) {
    const touched = [];
    if (key === 'metric') {
      metric = after.metric;
      activeMetricRef = after.manifest.metric;
    } else {
      for (const [id, target] of after.rows) {
        const current = rows.get(id);
        let next;
        if (key === 'late' && !current) {
          next = target;
          if (orderName === 'evidence') {
            if (!Object.hasOwn(backfill, id)) throw new Error('Missing historical-model prediction for ' + id);
            const ref = backfill[id];
            historicalPredictions.push({ id, ref });
            next = { ...target, prediction: ref };
          }
        }
        if (key === 'corrections' && current && current.label !== target.label) {
          next = { ...current, label: target.label };
        }
        if (key === 'model' && current && current.prediction !== target.prediction) {
          next = { ...current, prediction: target.prediction };
        }
        if (next) {
          rows.set(id, next);
          touched.push(id);
        }
      }
    }
    capture(key, changes[key], touched);
  }
  const final = states.at(-1);
  const expected = replay(store, latest);
  if (fingerprint(final.details) !== fingerprint(expected.details) ||
      fingerprint(final.score) !== fingerprint(expected.score)) {
    throw new Error('Bridge failed to reproduce the revised run');
  }
  const bridge = {
    kind: 'bridge/v1',
    original,
    latest,
    order: orderName,
    steps: [...ORDERS[orderName]],
    historicalPredictions,
  };
  return {
    order: orderName, original, latest, states, bridge, bridgeRef: fingerprint(bridge),
    originalTime: before.manifest.time, latestTime: after.manifest.time,
    net: subtract(final.score, states[0].score),
  };
}
