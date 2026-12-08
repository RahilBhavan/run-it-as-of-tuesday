# Benchmark and replay method

## Replay from pinned objects

A `run/v1` manifest points to a versioned metric and names its exact scenario membership. Each scenario pins one `label/v1` object and one `prediction/v1` object. JSON object keys are sorted before SHA-256 hashing. Array order is retained. Values must hold their expected types and record identifiers before they can be scored. The historical replay only resolves references reachable from its manifest. The date inside the manifest is a declared part of the fixture and its hash. No immutable availability log or per-object ingestion timestamp is checked.

The original metric is accuracy at a 50% threshold. The revised metric is balanced accuracy. It averages recall for interventions and recall for no-intervention cases. The Depot case also changes the threshold to 60%. A probability equal to the threshold counts as an intervention. Balanced accuracy is undefined for a single-class set, so replay fails with an error.

## Attribute the difference

Evidence first applies **label corrections → late membership → scoring definition → model predictions**. A late record uses its pinned old-model score at admission. Scoring first applies **scoring definition → model predictions → label corrections → late membership**. In that order late records enter after the model change, so they use their revised scores.

Take the difference between successive states. These margins telescope to the total change. Order matters because effects depend on the record mix, scoring definition, and model already in force. The endpoint alone is also available from the revised manifest. After comparing, the engine checks that the synthesized endpoint has the same score and per-record details as that independent replay.

A separate `bridge/v1` object pins both endpoint references, the named order, its ordered steps, and the scenario IDs and hashes of historical-model predictions actually used. The canonical SHA-256 of that object identifies the attribution inputs. Late-clip predictions used only in evidence-first replay live outside the endpoint manifests. Substituting one can change the intermediate bridge while leaving both endpoints and their metric references intact. The test suite exercises that case. Scoring-first replay does not use those predictions and therefore leaves them out of its bridge record.

| Orchard stage | Evidence first | Scoring first |
| --- | ---: | ---: |
| Published score | 5/8 (62.50%) | 5/8 (62.50%) |
| First change | Labels → 3/4 (+12.50 pp) | Metric → 7/12 (−4.17 pp) |
| Second change | Admission → 3/5 (−15.00 pp) | Predictions → 5/6 (+25.00 pp) |
| Third change | Metric → 7/12 (−1.67 pp) | Labels → 9/10 (+6.67 pp) |
| Fourth change | Predictions → 11/12 (+33.33 pp) | Admission → 11/12 (+1.67 pp) |

Both paths move from 5/8 to 11/12, an exact difference of 7/24 or about 29.17 percentage points. Values displayed at two decimal places can sum to a slightly different total.

## What was checked

[Design cases](../data/design-cases.mjs) list the human-readable tuples from which the [content-addressed input](../data/benchmark.json) is frozen. Cases isolate label reversal, admissions, threshold equality, aggregation changes, offsetting prediction changes, and retuned probabilities with unchanged classes. The Orchard bridge has independently worked fractions. For all seven examples, a direct worksheet-style test recomputes each stage from the readable tuples. Its score implementation groups booleans directly rather than reading engine counts or using the object cache.

The incremental scorer reuses only validated contributions with matching scenario ID, label hash, prediction hash, and decision threshold. The metric recomputes its aggregate from the current contribution set even when every contribution is reused. A cold replay creates a fresh contribution map for each stage. The benchmark compares the full per-stage outputs except the expected reuse count, including details, counts, reference IDs, and exact score fractions.

Frozen input fingerprint:

```
sha256:6ff412917156f3659d0ffefeba1250e1f03ea023f30257a8e1225799b775c8a3
```

The [results](../data/results.json) record 7 sets, 14 comparisons, 70 scored stage states, and 216 reused contributions out of 350 attempts. These are authored regression cases with an independent arithmetic check from the same tuples. They are neither a held-out real dataset nor a claim of independent human validation.

## Inspect the stored record

```sh
node src/cli.mjs replay orchard original
node src/cli.mjs compare orchard evidence
node src/cli.mjs object orchard <sha256-reference>
```

The first command prints the original run’s declared timestamp, metric reference, exact fractions, confusion counts, and scenario objects by hash. The comparison exports its bridge object and fingerprint. The browser shows the endpoint references, active metric, bridge fingerprint, and any used historical-model prediction references under **Replay inputs and fingerprints**.
