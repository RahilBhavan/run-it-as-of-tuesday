import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cases } from '../data/design-cases.mjs';
import { compare, ORDERS, replay } from '../src/engine.mjs';
import { fingerprint, put, resolve } from '../src/store.mjs';

const fixtures = JSON.parse(readFileSync(new URL('../data/benchmark.json', import.meta.url)));
const orchard = fixtures[0];
const fraction = ({ n, d }) => n / d;
const stripReuse = result => result.states.map(({ reused, ...step }) => step);
const cli = (...args) => execFileSync(process.execPath, ['src/cli.mjs', ...args], { encoding: 'utf8' });

function oracle(rows, actions, revisedThreshold) {
  const input = rows.filter(([, , old]) => old !== null || actions.includes('late'));
  const threshold = actions.includes('metric') ? revisedThreshold : 50;
  const outcomes = input.map(([, , old, revised, historical, latest]) => [
    old === null || actions.includes('corrections') ? revised : old,
    (actions.includes('model') ? latest : historical) >= threshold,
  ]);
  const correct = group => group.filter(([label, predicted]) => label === predicted).length / group.length;
  const positives = outcomes.filter(([label]) => label);
  const negatives = outcomes.filter(([label]) => !label);
  return actions.includes('metric') ? (correct(positives) + correct(negatives)) / 2 : correct(outcomes);
}

test('fingerprints depend on object content and ordering within arrays', () => {
  assert.equal(fingerprint({ b: 2, a: [1, 2] }), fingerprint({ a: [1, 2], b: 2 }));
  assert.notEqual(fingerprint([1, 2]), fingerprint([2, 1]));
  assert.notEqual(fingerprint({ a: 1 }), fingerprint({ a: '1' }));
});

test('historical run survives when every revised-only object is removed', () => {
  const before = orchard.store[orchard.original];
  const refs = [orchard.original, before.metric, ...before.rows.flatMap(row => [row.label, row.prediction])];
  const historicalStore = Object.fromEntries(refs.map(ref => [ref, orchard.store[ref]]));
  assert.deepEqual(replay(historicalStore, orchard.original), replay(orchard.store, orchard.original));
  assert.equal(replay(historicalStore, orchard.original).details.length, 8);
});

test('missing objects and changed bytes fail closed', () => {
  const before = orchard.store[orchard.original];
  const target = before.rows[0].prediction;
  const store = { ...orchard.store };
  delete store[target];
  assert.throws(() => replay(store, orchard.original), /Missing prediction\/v1/);
  store[target] = { ...orchard.store[target], score: 12 };
  assert.throws(() => replay(store, orchard.original), /Fingerprint mismatch/);
  assert.throws(() => resolve(store, orchard.original, 'label/v1'), /Expected label\/v1/);
  assert.throws(() => replay(store, '__proto__'), /Invalid object reference/);
});

test('run refuses a validly hashed object for a different scenario', () => {
  const store = { ...orchard.store };
  const before = orchard.store[orchard.original];
  const rows = before.rows.map((row, i) => i === 0 ? { ...row, label: before.rows[1].label } : row);
  const ref = put(store, { ...before, rows });
  assert.throws(() => replay(store, ref), /Object scenario mismatch/);
});

test('duplicate scenario IDs cannot silently alter a denominator', () => {
  const store = { ...orchard.store };
  const before = orchard.store[orchard.original];
  const ref = put(store, { ...before, rows: [...before.rows, before.rows[0]] });
  assert.throws(() => replay(store, ref), /Duplicate scenario SC-01/);
});

test('an unknown metric and single-class balanced accuracy are explicit errors', () => {
  const store = { ...orchard.store };
  const before = orchard.store[orchard.original];
  const metric = orchard.store[before.metric];
  const unknown = put(store, { ...metric, rule: 'accuracy/v2' });
  assert.throws(() => replay(store, put(store, { ...before, metric: unknown })), /Unsupported metric/);
  const balanced = put(store, { ...metric, rule: 'balanced-accuracy/v1' });
  assert.throws(() => replay(store, put(store, { ...before, metric: balanced, rows: before.rows.slice(0, 2) })),
    /requires both label classes/);
});

test('evidence-first admits late clips with pinned old predictions', () => {
  const result = compare(orchard);
  const admitted = result.states.find(state => state.key === 'late');
  const row = admitted.details.find(row => row.id === 'SC-09');
  assert.equal(row.label, orchard.store[orchard.latest].rows[8].label);
  assert.equal(row.prediction, orchard.backfill['SC-09']);
  assert.equal(row.bucket, 'fn');
  assert.throws(() => compare({ ...orchard, backfill: {} }), /Missing historical-model prediction/);
  assert.doesNotThrow(() => compare({ ...orchard, backfill: {} }, 'scoring'));
});

test('a substituted backfill changes bridge provenance without changing either endpoint', () => {
  const original = compare(orchard);
  const store = { ...orchard.store };
  const late = 'SC-09';
  const ref = put(store, { kind: 'prediction/v1', id: late, score: 60 });
  const modified = { ...orchard, store, backfill: { ...orchard.backfill, [late]: ref } };
  const replacement = compare(modified);
  assert.equal(replacement.original, original.original);
  assert.equal(replacement.latest, original.latest);
  assert.deepEqual(replacement.states[0], original.states[0]);
  assert.deepEqual(replacement.states.at(-1).score, original.states.at(-1).score);
  assert.deepEqual(replacement.states.at(-1).details, original.states.at(-1).details);
  assert.notDeepEqual(replacement.states.find(state => state.key === 'late').score,
    original.states.find(state => state.key === 'late').score);
  assert.notEqual(replacement.bridgeRef, original.bridgeRef);
  assert.equal(replacement.bridgeRef, fingerprint(replacement.bridge));
  assert.equal(replacement.bridge.kind, 'bridge/v1');
  assert.equal(replacement.bridge.historicalPredictions.find(item => item.id === late).ref, ref);
  assert.equal(compare(modified, 'scoring').bridgeRef, compare(orchard, 'scoring').bridgeRef);
  assert.deepEqual(compare(modified, 'scoring').bridge.historicalPredictions, []);
});

test('the Orchard score bridges match hand-worked fractions', () => {
  const evidence = compare(orchard);
  assert.deepEqual(evidence.states.map(row => row.score), [
    { n: 5, d: 8 }, { n: 3, d: 4 }, { n: 3, d: 5 }, { n: 7, d: 12 }, { n: 11, d: 12 },
  ]);
  const scoring = compare(orchard, 'scoring');
  assert.deepEqual(scoring.states.map(row => row.score), [
    { n: 5, d: 8 }, { n: 7, d: 12 }, { n: 5, d: 6 }, { n: 9, d: 10 }, { n: 11, d: 12 },
  ]);
});

test('changed threshold recomputes contributions and includes exact-threshold cases', () => {
  const depot = compare(fixtures.find(fixture => fixture.id === 'depot'));
  const metric = depot.states.find(state => state.key === 'metric');
  assert.equal(metric.reused, 0);
  assert.equal(metric.details.find(row => row.id === 'DP-01').bucket, 'fn');
  assert.equal(metric.details.find(row => row.id === 'DP-02').bucket, 'tp');
});

for (const fixture of fixtures) {
  test(fixture.name + ' matches the independent worksheet on both orders', () => {
    const design = cases.find(item => item.id === fixture.id);
    for (const [order, actions] of Object.entries(ORDERS)) {
      const incremental = compare(fixture, order);
      assert.deepEqual(stripReuse(incremental), stripReuse(compare(fixture, order, false)));
      for (const [index, state] of incremental.states.entries()) {
        assert.ok(Math.abs(fraction(state.score) - oracle(design.rows, actions.slice(0, index), design.threshold ?? 50)) < 1e-12);
      }
      const contributionSum = incremental.states.reduce((total, stage) => total + fraction(stage.delta), 0);
      assert.ok(Math.abs(contributionSum - fraction(incremental.net)) < 1e-12);
    }
  });
}

test('row details are stable when manifest membership arrives in a different order', () => {
  const store = { ...orchard.store };
  const original = orchard.store[orchard.original];
  const revised = orchard.store[orchard.latest];
  const changed = {
    ...orchard, store,
    original: put(store, { ...original, rows: [...original.rows].reverse() }),
    latest: put(store, { ...revised, rows: [...revised.rows].reverse() }),
  };
  assert.notEqual(changed.original, orchard.original);
  const expected = compare(orchard).states;
  for (const [index, stage] of compare(changed).states.entries()) {
    const reference = expected[index];
    assert.deepEqual(stage.score, reference.score);
    assert.deepEqual(stage.details, reference.details);
  }
});

test('CLI reproduces frozen artifacts byte for byte and exposes provenance', () => {
  assert.equal(cli('replay', 'orchard', 'original'), cli('replay', 'orchard', 'original'));
  const result = JSON.parse(cli('replay', 'orchard', 'original'));
  assert.deepEqual(result.score, { n: 5, d: 8 });
  assert.equal(JSON.parse(cli('object', 'orchard', result.metricRef)).rule, 'accuracy/v1');
  const report = JSON.parse(cli('compare', 'orchard', 'evidence'));
  assert.equal(report.bridgeRef, fingerprint(report.bridge));
  assert.match(cli('check'), /byte for byte/);
  const bad = spawnSync(process.execPath, ['src/cli.mjs', 'compare', 'orchard', 'random'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown bridge order/);
});
