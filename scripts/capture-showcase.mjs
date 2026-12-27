/**
 * Regenerates the demo media: the landing page clip, one still per mode, the
 * README animation and screenshots of the running app. Needs ffmpeg on PATH.
 *
 * The camera in all of it is the synthetic performer, never a real person.
 *
 *   npm run showcase            everything (about 10 minutes without a GPU)
 *   npm run showcase -- clip    only the clip    (also: modes, screens)
 */
import { spawnSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frames = path.join(root, 'test-results/showcase');
const demo = path.join(root, 'public/demo');
const media = path.join(root, 'docs/media');
const only = process.argv[2];
const FPS = 30;
const PORT = 5197;
const ORIGIN = `http://localhost:${PORT}`;
const GRAPHICS = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** When each mode looks most like itself: [mode, start, capture time, time to press Freeze]. */
const MODE_STILLS = [
  ['reality-break', 2, 4.4],
  ['digital-ghost', 16.6, 17.42],
  ['matrix', 0.9, 2.2],
  ['human-glitch', 1.6, 2.6],
  ['particle-universe', 5, 6.7],
  ['frozen-moment', 2.4, 4.6, 3],
  ['chaos', 1.2, 2.2],
  ['clean', 6.4, 6.6],
];

function ffmpeg(...args) {
  const { status, error } = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], {
    stdio: 'inherit',
  });
  if (error || status !== 0) throw error ?? new Error(`ffmpeg exited with ${status}`);
}

const launch = (args = []) =>
  chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: [...GRAPHICS, ...args],
  });

async function renderFrames(page, { mode, from, to, freezeAt }, onFrame) {
  await page.evaluate(() => window.showcase.reset(110_000));
  for (let i = Math.round(from * FPS); i <= Math.round(to * FPS); i++) {
    if (freezeAt !== undefined && i === Math.round(freezeAt * FPS)) {
      await page.evaluate((m) => window.showcase.press('freeze', m), mode);
    }
    const wanted = onFrame.every || i === Math.round(to * FPS);
    const data = await page.evaluate(
      ([t, dt, m, c]) => window.showcase.frame(t, dt, m, c),
      [i / FPS, 1 / FPS, mode, wanted],
    );
    if (data) await onFrame.save(Buffer.from(data.split(',')[1], 'base64'), i);
  }
}

async function renderClip(page) {
  let index = 0;
  await renderFrames(
    page,
    { mode: 'reality-break', from: 1.2, to: 24.6 },
    {
      every: true,
      save: (jpeg) =>
        writeFile(path.join(frames, `clip-${String(index++).padStart(5, '0')}.jpg`), jpeg),
    },
  );
  const input = ['-framerate', String(FPS), '-i', path.join(frames, 'clip-%05d.jpg')];
  const encode = (args, file) => ffmpeg(...input, ...args, '-pix_fmt', 'yuv420p', file);
  // Glitch noise barely compresses, so sizes are capped by bitrate instead of a quality target.
  const h264 = (rate, peak) => [
    '-c:v',
    'libx264',
    '-b:v',
    rate,
    '-maxrate',
    peak,
    '-bufsize',
    peak,
  ];
  const web = ['-movflags', '+faststart'];
  encode(['-vf', 'scale=960:-2', ...h264('1500k', '2500k'), ...web], path.join(demo, 'hero.mp4'));
  encode([...h264('4M', '6M'), ...web], path.join(media, 'demo.mp4'));
  const still = path.join(frames, 'clip-00160.jpg');
  ffmpeg('-i', still, '-vf', 'scale=960:-2', '-q:v', '5', path.join(demo, 'hero.jpg'));
  const palette =
    'fps=8,scale=440:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none';
  ffmpeg('-ss', '1', '-t', '11', ...input, '-vf', palette, path.join(media, 'demo.gif'));
}

async function renderModeStills(page) {
  await mkdir(path.join(demo, 'modes'), { recursive: true });
  for (const [mode, from, to, freezeAt] of MODE_STILLS) {
    const frame = path.join(frames, `${mode}.jpg`);
    await renderFrames(
      page,
      { mode, from, to, freezeAt },
      {
        every: false,
        save: (jpeg) => writeFile(frame, jpeg),
      },
    );
    ffmpeg('-i', frame, '-vf', 'scale=640:-1', '-q:v', '4', path.join(demo, `modes/${mode}.jpg`));
    ffmpeg('-i', frame, '-q:v', '3', path.join(media, `mode-${mode}.jpg`));
  }
}

/** Screenshots of the real interface, with the performer as Chromium's camera. */
async function captureScreens() {
  const browser = await launch([
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-video-capture=${path.join(root, 'tests/e2e/fixtures/performer.mjpeg')}`,
  ]);
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  // Chromium names a file-backed camera after its path on disk.
  await page.addInitScript(() => {
    Object.defineProperty(MediaStreamTrack.prototype, 'label', {
      get: () => 'Synthetic performer',
    });
  });
  const shoot = (name) =>
    page.screenshot({ path: path.join(media, `${name}.jpg`), type: 'jpeg', quality: 88 });
  const isActive = (gesture) =>
    page.locator(`[data-gesture=${gesture}][data-active=true]`).waitFor({ timeout: 90_000 });

  await page.goto(ORIGIN);
  await page.waitForTimeout(6000);
  await shoot('landing');

  await page.goto(`${ORIGIN}/#/setup`);
  await page.getByRole('button', { name: 'Turn on camera' }).click();
  await page.getByText(/Tracking \d hand/).waitFor({ timeout: 60_000 });
  await shoot('camera-setup');

  await page.getByRole('link', { name: 'Practice the gestures' }).click();
  await page.locator('[data-gesture=palm][data-recognised=true]').waitFor({ timeout: 90_000 });
  await page.getByText(/Tracking \d hand/).waitFor({ timeout: 60_000 });
  await shoot('practice');

  await page.getByRole('link', { name: 'Continue to the studio' }).click();
  await isActive('point');
  await page.waitForTimeout(700);
  await shoot('studio-reality-break');
  await isActive('pinch');
  await page.waitForTimeout(1200);
  await shoot('studio-gesture-pinch');

  await page.keyboard.press('5');
  await page.getByRole('tab', { name: 'Particles' }).click();
  await isActive('palm');
  await page.waitForTimeout(900);
  await shoot('studio-particle-universe');

  await page.keyboard.press('4');
  await page.getByRole('tab', { name: 'Mode' }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Record', exact: true }).click();
  await page.waitForTimeout(8000);
  await shoot('recording');
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('heading', { name: 'Your recording is ready' }).waitFor();
  await page.waitForTimeout(2500);
  await shoot('export');
  await browser.close();
}

await rm(frames, { recursive: true, force: true });
for (const directory of [frames, demo, media]) await mkdir(directory, { recursive: true });
const server = await createServer({
  root,
  server: { port: PORT, strictPort: true },
  logLevel: 'error',
});
await server.listen();

try {
  if (only !== 'screens') {
    const browser = await launch();
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(error));
    await page.goto(`${ORIGIN}/tests/harness/showcase.html`);
    await page.waitForFunction('window.showcase?.ready');
    if (only !== 'modes') await renderClip(page);
    if (only !== 'clip') await renderModeStills(page);
    await browser.close();
  }
  if (!only || only === 'screens') await captureScreens();
} finally {
  await server.close();
}
