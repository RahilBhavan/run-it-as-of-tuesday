import { writeFileSync } from 'node:fs';
import { cases } from '../data/design-cases.mjs';
import { put } from './store.mjs';

const time = { original: '2026-11-10T16:00:00Z', latest: '2026-11-13T17:15:00Z' };
const fixtures = cases.map(({ id, name, description, rows, threshold = 50 }) => {
  const store = {};
  const backfill = {};
  const originalRows = [];
  const latestRows = [];
  for (const [scenario, title, before, after, oldScore, newScore] of rows) {
    const label = value => put(store, { kind: 'label/v1', id: scenario, value });
    const prediction = score => put(store, { kind: 'prediction/v1', id: scenario, score });
    const oldPrediction = prediction(oldScore);
    if (before === null) {
      backfill[scenario] = oldPrediction;
    } else {
      originalRows.push({ id: scenario, title, label: label(before), prediction: oldPrediction });
    }
    latestRows.push({ id: scenario, title, label: label(after), prediction: prediction(newScore) });
  }
  const run = (key, rule, threshold, rows) => put(store, {
    kind: 'run/v1',
    time: time[key],
    metric: put(store, { kind: 'metric/v1', rule, threshold }),
    rows,
  });
  return {
    id, name, description, store, backfill,
    original: run('original', 'accuracy/v1', 50, originalRows),
    latest: run('latest', 'balanced-accuracy/v1', threshold, latestRows),
  };
});

writeFileSync(new URL('../data/benchmark.json', import.meta.url), JSON.stringify(fixtures, null, 2) + '\n');
