import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { compare, ORDERS, replay } from './engine.mjs';
import { fingerprint, resolve } from './store.mjs';

const fixtures = JSON.parse(readFileSync(new URL('../data/benchmark.json', import.meta.url)));
const reportPath = new URL('../site/report.json', import.meta.url);
const summaryPath = new URL('../data/results.json', import.meta.url);

function withoutReuse(result) {
  return { ...result, states: result.states.map(({ reused, ...state }) => state) };
}

function reports() {
  return fixtures.map(fixture => ({
    id: fixture.id, name: fixture.name, description: fixture.description,
    comparisons: Object.fromEntries(Object.keys(ORDERS).map(order => [order, compare(fixture, order)])),
  }));
}

function benchmark() {
  return {
    fixtureKey: fingerprint(fixtures),
    fixtureCount: fixtures.length,
    comparisons: fixtures.flatMap(fixture => Object.keys(ORDERS).map(order => {
      const incremental = compare(fixture, order);
      const full = compare(fixture, order, false);
      if (!isDeepStrictEqual(withoutReuse(incremental), withoutReuse(full))) {
        throw new Error('Incremental and cold replay diverge for ' + fixture.id + ' ' + order);
      }
      return {
        fixture: fixture.id, order, bridgeRef: incremental.bridgeRef, stages: incremental.states.length,
        original: incremental.states[0].score,
        revised: incremental.states.at(-1).score, net: incremental.net,
        reused: incremental.states.reduce((sum, state) => sum + state.reused, 0),
        scored: incremental.states.reduce((sum, state) => sum + state.details.length, 0),
      };
    })),
  };
}

function json(value) {
  return JSON.stringify(value, null, 2) + '\n';
}

function source(fixture, ref) {
  if (!Object.hasOwn(fixture.store, ref)) throw new Error('Missing object ' + ref);
  return resolve(fixture.store, ref, fixture.store[ref].kind);
}

function main([command, id = 'orchard', option = 'original']) {
  if (command === 'build') {
    writeFileSync(reportPath, json(reports()));
    writeFileSync(summaryPath, json(benchmark()));
    return;
  }
  if (command === 'check') {
    if (readFileSync(reportPath, 'utf8') !== json(reports()) ||
        readFileSync(summaryPath, 'utf8') !== json(benchmark())) {
      throw new Error('Generated evidence is stale. Run npm run build');
    }
    console.log('Browser report and benchmark results match the frozen inputs byte for byte.');
    return;
  }
  if (command === 'benchmark') {
    process.stdout.write(json(benchmark()));
    return;
  }
  const fixture = fixtures.find(fixture => fixture.id === id);
  if (!fixture) throw new Error('Unknown fixture: ' + id);
  if (command === 'replay' && ['original', 'latest'].includes(option)) {
    process.stdout.write(json(replay(fixture.store, fixture[option])));
  } else if (command === 'compare') {
    process.stdout.write(json(compare(fixture, option === 'original' ? 'evidence' : option)));
  } else if (command === 'object') {
    process.stdout.write(json(source(fixture, option)));
  } else {
    throw new Error('Usage: node src/cli.mjs <build|check|benchmark|replay|compare|object> [fixture] [original|latest|evidence|scoring|sha256:…]');
  }
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
