/**
 * Renders the synthetic performer used by the demo clip and the end-to-end
 * tests. Needs ffmpeg on PATH. The figure is modelled in code, so no footage
 * of a real person is involved.
 *
 *   node scripts/render-performer.mjs                 full clip + camera feed
 *   node scripts/render-performer.mjs --stills 3,7.5  single frames for review
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { DURATION_SECONDS } from './performer/choreography.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const framesDir = path.join(root, 'test-results/performer-frames');
const FPS = 30;

function ffmpeg(args) {
  const result = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  if (result.error) throw new Error('ffmpeg is required to encode the performer clip.');
  if (result.status !== 0) throw new Error(`ffmpeg exited with ${result.status}`);
}

const stillsFlag = process.argv.indexOf('--stills');
const times =
  stillsFlag > 0
    ? process.argv[stillsFlag + 1].split(',').map(Number)
    : Array.from({ length: DURATION_SECONDS * FPS }, (_, i) => i / FPS);

await rm(framesDir, { recursive: true, force: true });
await mkdir(framesDir, { recursive: true });
const server = await createServer({
  configFile: false,
  root: path.join(root, 'scripts/performer'),
  server: { port: 5199, fs: { allow: [root] } },
  logLevel: 'error',
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => console.error(error));
  await page.goto('http://localhost:5199/');
  await page.waitForFunction('window.performerReady');
  for (const [i, time] of times.entries()) {
    const dataUrl = await page.evaluate((t) => window.renderAt(t), time);
    const name = stillsFlag > 0 ? `still-${time}.jpg` : `${String(i).padStart(5, '0')}.jpg`;
    await writeFile(path.join(framesDir, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
  }
} finally {
  await browser.close();
  await server.close();
}

if (stillsFlag < 0) {
  const input = ['-framerate', String(FPS), '-i', path.join(framesDir, '%05d.jpg')];
  const fixtures = path.join(root, 'tests/e2e/fixtures');
  await mkdir(fixtures, { recursive: true });
  await mkdir(path.join(root, 'public/demo'), { recursive: true });
  // Chromium's fake camera reads MJPEG, which keeps the fixture far smaller than raw Y4M.
  ffmpeg([...input, '-c:v', 'mjpeg', '-q:v', '6', path.join(fixtures, 'performer.mjpeg')]);
  ffmpeg([
    ...input,
    '-c:v',
    'libvpx-vp9',
    '-b:v',
    '0',
    '-crf',
    '36',
    '-row-mt',
    '1',
    '-cpu-used',
    '4',
    '-pix_fmt',
    'yuv420p',
    '-an',
    path.join(root, 'public/demo/performer.webm'),
  ]);
}
