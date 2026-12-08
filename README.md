# Run It As Of Tuesday: replay a published evaluation from its pinned inputs


**Live:** https://rahilbhavan.github.io/run-it-as-of-tuesday/
![The synthetic Orchard evaluation goes from 62.5% accuracy on Tuesday to 91.67% balanced accuracy on Friday. The evidence-first replay shows the separate steps for label corrections, late records, the metric change, and revised predictions.](docs/replay-desktop.png)

An evaluator publishes a score, then receives corrections and a new scoring rule. This tool reconstructs the original run from the objects listed in its pinned manifest and explains the revised score one change at a time. The browser demo shows the labels, predictions, and fingerprints behind each step. A separate bridge fingerprint identifies attribution inputs, including historical-model predictions used for late records.

## What it does

- **Replays a pinned run.** In the Orchard fixture, Tuesday's original run scores **62.5% accuracy across 8 scenarios** on November 10, 2026. Friday's run scores **91.67% balanced accuracy across 10 scenarios** on November 13, 2026.
- **Shows order-dependent attribution.** In the evidence-first bridge, revised predictions add **33.33 percentage points**. Applying the scoring changes first assigns revised predictions **25.00 points**. Both orders produce an overall difference of **29.17 points** between the published scores.
- **Checks incremental replay against cold scoring.** All **14 comparisons** across seven synthetic fixture sets and two replay orders matched. The cache reused **216 of 350 record evaluations** during the bridge steps. This counts reused contributions and does not measure elapsed time. [Frozen results](data/results.json)

## How it works

The Node evaluator verifies the SHA-256 fingerprints of the run manifest, scoring configuration, labels, and predictions, then scores each scenario. The comparison walks a four-step counterfactual path and verifies the final state against a separate replay of the revised manifest. The static web report is generated from those same runs.

## Run it

Requires Node.js 22 or newer and Python 3 for the static browser server. Testing and generated-artifact verification ran on Node.js 24.22.0. The test suite passed 19 tests.

```sh
npm test
node src/cli.mjs check
npm run benchmark
node src/cli.mjs replay orchard original
node src/cli.mjs compare orchard scoring
npm run serve
```

Open [localhost:8022](http://localhost:8022). Compare the two orders, choose a replay step, and click a scenario for its provenance. Run `npm run build` after changing the engine or frozen input. A revision to the fixture design requires `node src/freeze.mjs` before the build.

## Repository layout

- `src/` holds the object store, evaluation engine, generator, and CLI.
- `data/` holds the readable synthetic fixture design, frozen input, and results.
- `site/` holds the static demo and generated report.
- `tests/` holds unit and benchmark checks.
- `scripts/` holds the optional Chromium interaction check.

## Documentation

- [Benchmark and replay method](docs/method.md)
- [Decision log](docs/decisions.md)
- [Exact visual and browser verification](docs/verification.md)
- [Phone screenshot](docs/replay-phone.png) and [open provenance panel](docs/replay-provenance.png)

## Scope and limits

- All scenario records, dates, and model probabilities in the dataset are authored examples for this project. No driving logs or video clips were used.
- The score change compares published results with different scoring definitions and memberships. The bridge decomposes that difference under a stated order. It does not estimate causal effects or real model quality.
- SHA-256 detects changes relative to a trusted reference. Run dates are declared metadata. The project does not verify when any individual object arrived or became available.
- The comparison supports additive membership changes and binary classification. It uses saved historical-model probabilities for late clips in the evidence-first path.

## License

No license file yet. The bundled [Archivo](site/assets/OFL-Archivo.txt) and [IBM Plex Sans](site/assets/OFL-IBMPlex.txt) fonts retain their own Open Font Licenses.

Part of [Rahil Bhavan's projects](https://github.com/RahilBhavan).
