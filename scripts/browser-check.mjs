import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.REPLAY_URL || 'http://127.0.0.1:8022';
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch({ executablePath });
const views = [[1440, 1270], [390, 844], [320, 800]];
const checks = [];

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const srgb = Number.parseInt(pair, 16) / 255;
    return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

function contrast(a, b) {
  const levels = [luminance(a), luminance(b)].sort((low, high) => low - high);
  return (levels[1] + .05) / (levels[0] + .05);
}

try {
  for (const [width, height] of views) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.locator('#investigate').waitFor();
    await page.evaluate(() => document.fonts.ready);

    assert.equal(await page.locator('#original-score').innerText(), '62.5%');
    assert.equal(await page.locator('#latest-score').innerText(), '91.67%');
    assert.match(await page.locator('#net-change').innerText(), /\+29\.17 pp/);
    const layout = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
      archivo: document.fonts.check('850 48px Archivo'),
      plex: document.fonts.check('400 17px "IBM Plex Sans"'),
      colors: ['--ink', '--paper', '--accent'].map(
        property => getComputedStyle(document.documentElement).getPropertyValue(property).trim(),
      ),
    }));
    assert.equal(layout.viewport, layout.content);
    assert.ok(layout.archivo && layout.plex);
    const axesAlign = await page.evaluate(() => {
      const { left, right } = document.querySelector('.scale').getBoundingClientRect();
      const track = document.querySelector('.track').getBoundingClientRect();
      return Math.abs(left - track.left) <= 1 && Math.abs(right - track.right) <= 1;
    });
    assert.ok(axesAlign);
    const [ink, paper, accent] = layout.colors;
    assert.deepEqual([ink, paper, accent], ['#142e28', '#f4f5ef', '#dfff5e']);
    assert.ok(contrast(ink, paper) >= 4.5);
    assert.ok(contrast(ink, accent) >= 4.5);
    if (width === views[0][0]) {
      checks.push('Ink contrast on paper ' + contrast(ink, paper).toFixed(2) +
        ':1 and on citrus ' + contrast(ink, accent).toFixed(2) + ':1');
    }
    if (process.env.REPLAY_SCREENSHOTS) {
      await page.screenshot({
        path: process.env.REPLAY_SCREENSHOTS + '/replay-' + width + '.png',
        fullPage: width !== 1440,
      });
    }

    await page.keyboard.press('Tab'); // Skip link
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to the score replay');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'investigate');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fixture');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'order');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await page.getByRole('button', { name: /published run/i }).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#records tr').count(), 8);
    const focus = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.equal(focus, 'solid');

    await page.getByRole('button', { name: /correct labels/i }).click();
    await page.selectOption('#row-filter', 'changed');
    assert.equal(await page.locator('#records tr').count(), 1);
    await page.getByRole('button', { name: /pedestrian behind van/i }).click();
    assert.match(await page.locator('#record-outcome').innerText(), /Correct intervention.*false intervention/i);
    const objectId = await page.locator('#record-versions code').first().innerText();
    assert.match(objectId, /^sha256:[a-f0-9]{64}$/);
    await page.locator('summary').click();
    const fingerprints = page.locator('#fingerprints');
    assert.equal(await fingerprints.locator('code').count(), 6);
    assert.match(await fingerprints.innerText(), /Replay bridge v1\s+sha256:[a-f0-9]{64}/);
    assert.match(await fingerprints.innerText(), /Historical-model prediction · SC-09/);
    const evidenceBridge = await fingerprints.locator('code').nth(3).innerText();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width === 390 && process.env.REPLAY_SCREENSHOTS) {
      await page.locator('.inspector').screenshot({
        path: process.env.REPLAY_SCREENSHOTS + '/replay-provenance-390.png',
      });
    }

    await page.selectOption('#order', 'scoring');
    const order = await page.locator('.stage-label').allInnerTexts();
    assert.match(order[1], /Change the metric/);
    assert.equal(await fingerprints.locator('code').count(), 4);
    assert.notEqual(await fingerprints.locator('code').nth(3).innerText(), evidenceBridge);
    assert.equal(await page.locator('#latest-score').innerText(), '91.67%');
    await page.selectOption('#fixture', 'depot');
    await page.getByRole('button', { name: /change the metric/i }).click();
    assert.match(await page.locator('#evidence-summary').innerText(), /60% threshold/);
    assert.equal(await page.locator('#records tr').count(), 2);
    await page.getByRole('button', { name: /published run/i }).click();
    assert.match(await page.locator('#records').innerText(), /No records match/);

    assert.deepEqual(errors, []);
    checks.push(width + '×' + height + ' keyboard, filters, order, fingerprints, fonts and layout');
    await page.close();
  }
  const failed = await browser.newPage();
  await failed.route('**/report.json', route => route.abort());
  await failed.goto(url);
  assert.match(await failed.locator('#message').innerText(), /Could not load/);
  assert.equal(await failed.locator('#investigate').isVisible(), false);
  checks.push('Missing report displays an explicit error');
  console.log(checks.join('\n'));
} finally {
  await browser.close();
}
