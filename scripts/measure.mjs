/**
 * Measures a running production build (`npm run preview`): frame and inference
 * rates per mode, and memory over a longer session. Uses the sample clip.
 *
 *   node scripts/measure.mjs [url] [minutes]
 *
 * Set HEADED=1 on a machine with a GPU, otherwise the result describes
 * Chromium's software renderer and not the graphics card.
 */
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4173';
const minutes = Number(process.argv[3] ?? 3);
const headed = Boolean(process.env.HEADED);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: !headed,
  args: headed ? [] : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const devtools = await page.context().newCDPSession(page);
await devtools.send('HeapProfiler.enable');
await devtools.send('Performance.enable');

async function memory() {
  await devtools.send('HeapProfiler.collectGarbage');
  const { metrics } = await devtools.send('Performance.getMetrics');
  const read = (name) => metrics.find((metric) => metric.name === name)?.value ?? 0;
  return `${(read('JSHeapUsedSize') / 1e6).toFixed(1)} MB heap, ${read('Nodes')} DOM nodes`;
}

async function openStudio() {
  await page.goto(`${url}/#/studio`);
  await page.getByRole('button', { name: 'Use the sample clip' }).click();
  await page.getByText(/Tracking \d hand/).waitFor();
}

await page.addInitScript(() => {
  if (localStorage.getItem('reality-glitch-settings')) return;
  const state = { showDiagnostics: true };
  localStorage.setItem('reality-glitch-settings', JSON.stringify({ state, version: 1 }));
});
await openStudio();
await page.getByRole('tab', { name: 'Settings' }).click();
console.log(`${await browser.version()} on ${process.platform}`);

// Let the quality governor settle first.
await page.waitForTimeout(25_000);
for (let key = 1; key <= 8; key++) {
  await page.keyboard.press(String(key));
  await page.waitForTimeout(6000);
  const name = await page.locator('[aria-label="Visual mode"] [aria-pressed=true]').innerText();
  const rows = (await page.getByTestId('diagnostics').innerText()).replace(/\n+/g, ' ');
  console.log(`${name}: ${rows}`);
}

await page.keyboard.press('7');
for (let i = 0; i <= minutes; i++) {
  if (i > 0) await page.waitForTimeout(60_000);
  console.log(`Chaos Mode, minute ${i}: ${await memory()}`);
}
for (let visit = 1; visit <= 10; visit++) {
  await page.getByRole('link', { name: 'Reality Glitch' }).click();
  await page.waitForTimeout(300);
  await openStudio();
  if (visit % 5 === 0) console.log(`After reopening the studio ${visit} times: ${await memory()}`);
}
await browser.close();
