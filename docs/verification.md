# Verification record

## Reproducible checks

- `npm test` passed 19 tests on Node.js 24.22.0.
- `node src/cli.mjs check` regenerated the report and benchmark in memory and matched committed bytes.
- `npm run benchmark` checked 14 comparisons over seven synthetic fixture sets.
- Chromium 158.0.8127.88 verified the browser at 1440 × 1270, 390 × 844, and 320 × 800 pixels. The run exercised skip-to-content, the native keyboard path to select a stage, visible focus, comparing both orders, evidence filters, the record version inspector, a higher decision threshold, and the empty-result path. The bridge fingerprint changed when switching replay order. Evidence-first displayed both historical-model prediction references. Scoring-first displayed neither. It separately intercepted the generated report request and confirmed a visible error.
- Each viewport loaded both local font families and reported no horizontal overflow. The scale and bar track boundaries matched within a pixel. The replay has no animation and was checked with reduced motion enabled.

Run the browser checks with a separate local Playwright install and the site listening at its documented URL.

```sh
CHROMIUM_PATH=/usr/bin/chromium PLAYWRIGHT_MODULE=/absolute/path/to/playwright \
  node scripts/browser-check.mjs
```

The browser script uses `http://127.0.0.1:8022` by default. `REPLAY_URL` can point to another served copy. Supply an existing directory as `REPLAY_SCREENSHOTS` to capture the desktop and full phone pages. In the verification run the browser batch used the shared workload admission gate.

## Exact visual review

Design owner: Proofline / Rahil Bhavan 1.0.0. The visual uses Archivo display, IBM Plex Sans reading and utility text, an ink-on-paper layout, and citrus for current selection and revised comparison. Primary ink contrast is 13.20:1 on paper and 12.82:1 on citrus. Selection is indicated by pressed state and text as well as fill. The score values, scale, and scenario names remain legible without color. Deltas use signed percentage points. The viewport checks showed distinct word spaces after the line break reflow. The chart and screenshot values match the Orchard arithmetic in the [method](method.md).

The exact desktop, 390px, and open provenance captures were visually inspected. The 320px layout was mechanically checked. No Firefox, Safari, screen reader, independent participant, or color-vision simulator was tested. No social post or standalone social asset is part of this project.

| File | SHA-256 |
| --- | --- |
| [Page](../site/index.html) | `f22a9decd8dda298ada035d420cf5f40e412e8edc36a4f7fbd3e22c4acb1bb77` |
| [Styles](../site/style.css) | `23cd28641f307f28b15e6233899b257d7dfe061eda2cd8360280dad1268ecadd` |
| [UI script](../site/app.mjs) | `3e6bf1d25cdeef4d3f6b903069fee767de179378df4896204e738660d7abd9b6` |
| [Browser report](../site/report.json) | `72ffe213fae687484556af4edb300f947b05b46399bbf47fdc04cc2a9cbba6f2` |
| [Desktop capture](replay-desktop.png) | `15bdd3c95348920520431d0b1338221eab70f5b7bbfa19d2ef44645ed2a10693` |
| [Phone capture](replay-phone.png) | `a201347103ded84dd5038d76b0474bf94f6014dd0f9f52fc9e66abbd076deeca` |
| [Open provenance capture](replay-provenance.png) | `8b94cfec55e654882c86667d09ea523b7eef6bd991c4de4ef7c3b96151c9c174` |
