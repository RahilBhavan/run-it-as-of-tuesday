# Verification record

## Reproducible checks

- `npm test` passed 18 tests on Node.js 24.22.0.
- `node src/cli.mjs check` regenerated the report and benchmark in memory and matched committed bytes.
- `npm run benchmark` checked 14 comparisons over seven synthetic fixture sets.
- Chromium 158.0.8127.88 verified the browser at 1440 × 1270, 390 × 844, and 320 × 800 pixels. The run exercised skip-to-content, the native keyboard path to select a stage, visible focus, comparing both orders, evidence filters, the record version inspector, a higher decision threshold, and the empty-result path. It separately intercepted the generated report request and confirmed a visible error.
- Each viewport loaded both local font families and reported no horizontal overflow. The scale and bar track boundaries matched within a pixel. The replay has no animation and was checked with reduced motion enabled.

Run the browser checks with a separate local Playwright install and the site listening at its documented URL.

```sh
CHROMIUM_PATH=/usr/bin/chromium PLAYWRIGHT_MODULE=/absolute/path/to/playwright \
  node scripts/browser-check.mjs
```

The browser script uses `http://127.0.0.1:8022` by default. `REPLAY_URL` can point to another served copy. Supply an existing directory as `REPLAY_SCREENSHOTS` to capture the desktop and full phone pages. In the verification run the browser batch used the shared workload admission gate.

## Exact visual review

Design owner: Proofline / Rahil Bhavan 1.0.0. The visual uses Archivo display, IBM Plex Sans reading and utility text, an ink-on-paper layout, and citrus for current selection and revised comparison. Primary ink contrast is 13.20:1 on paper and 12.82:1 on citrus. Selection is indicated by pressed state and text as well as fill. The score values, scale, and scenario names remain legible without color. Deltas use signed percentage points. The viewport checks showed distinct word spaces after the line break reflow. The chart and screenshot values match the Orchard arithmetic in the [method](method.md).

The exact desktop and 390px captures were visually inspected. The 320px layout was mechanically checked. No Firefox, Safari, screen reader, independent participant, or color-vision simulator was tested. No social post or standalone social asset is part of this project.

| File | SHA-256 |
| --- | --- |
| [Page](../site/index.html) | `735c5792f43284104fac94b84cd1cd20916d9b169252aa50f3ee3cf6b172f18a` |
| [Styles](../site/style.css) | `23cd28641f307f28b15e6233899b257d7dfe061eda2cd8360280dad1268ecadd` |
| [UI script](../site/app.mjs) | `bae8ccd3553865786b8312ae784d5b5e3ad0d0ffa8b33366c898e7070c75851b` |
| [Browser report](../site/report.json) | `61b7be127153ccafa37a79cacdf89e33b8cce331966f4fccefc06c7b0ab3bcf8` |
| [Desktop capture](replay-desktop.png) | `18185a25b734ff21a4e8f3c14603678ec8e2aa699d18ac812af4f9589edb3257` |
| [Phone capture](replay-phone.png) | `240edbf5d551b25ea7f322d0fbd79be7a951890e7fb18756c8e17723db477146` |
