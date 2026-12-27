import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { difference, openStudio, picture, thumbnail, watchErrors } from './helpers';

test('goes from the landing page to the studio with a live, tracked picture', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your gestures.');
  await page.getByRole('link', { name: 'Start studio' }).first().click();

  await page.getByRole('button', { name: 'Turn on camera' }).click();
  await expect(page.getByText('960 × 540')).toBeVisible();
  await expect(page.getByText('It does not offer the resolution you chose.')).toBeVisible();
  await expect(page.getByText(/Tracking \d hand/)).toBeVisible();

  await page.getByRole('link', { name: 'Practice the gestures' }).click();
  await expect(page.locator('[data-gesture=palm][data-recognised=true]')).toBeVisible();
  await page.getByRole('link', { name: 'Continue to the studio' }).click();
  await expect(page.getByRole('tab', { name: 'Mode' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('gestures in front of the camera trigger effects', async ({ page }) => {
  await openStudio(page);
  for (const gesture of ['palm', 'pinch', 'point']) {
    await expect(page.locator(`[data-gesture=${gesture}][data-active=true]`)).toBeVisible({
      timeout: 60_000,
    });
  }
});

test('every mode draws a different picture from the same camera', async ({ page }) => {
  const errors = watchErrors(page);
  // Without gestures, only the mode itself can change the picture.
  await openStudio(page, { gesturesEnabled: false, mode: 'clean' });
  await expect(page.getByText('Looking for hands').or(page.getByText(/Tracking/))).toBeVisible();
  await page.waitForTimeout(2500);
  const clean = await thumbnail(page);
  expect(Math.max(...clean)).toBeGreaterThan(120);

  const looks: [string, number[]][] = [['Clean Camera', clean]];
  for (const mode of [
    'Reality Break',
    'Digital Ghost',
    'Matrix Mode',
    'Human Glitch',
    'Particle Universe',
    'Frozen Moment',
    'Chaos Mode',
  ]) {
    const button = page.getByRole('button', { name: mode });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    if (mode === 'Frozen Moment') await page.getByRole('button', { name: 'Freeze' }).click();
    await page.waitForTimeout(2500);
    looks.push([mode, await thumbnail(page)]);
  }
  for (const [i, [name, look]] of looks.entries()) {
    for (const [other, otherLook] of looks.slice(i + 1)) {
      expect(difference(look, otherLook), `${name} and ${other}`).toBeGreaterThan(1.2);
    }
  }
  expect(errors).toEqual([]);
});

test('buttons do everything the gestures do', async ({ page }) => {
  await openStudio(page, { gesturesEnabled: false, showSkeleton: false });
  await page.waitForTimeout(4000);

  await page.getByRole('button', { name: 'Freeze' }).click();
  await expect(page.getByText('Frozen. Open your palm or press F')).toBeVisible();
  await page.waitForTimeout(1500);
  const frozen = await thumbnail(page);
  await page.waitForTimeout(1500);
  expect(difference(frozen, await thumbnail(page))).toBeLessThan(0.2);
  await page.keyboard.press('f');
  await expect(page.getByText('Frozen. Open your palm')).toBeHidden();

  for (const name of ['Glitch', 'Particle breakup', 'Gather particles', 'Explosion']) {
    await page.waitForTimeout(6000);
    const before = await thumbnail(page);
    await page.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(1100);
    expect(difference(before, await thumbnail(page)), name).toBeGreaterThan(3);
  }
  await page.getByRole('button', { name: 'Reverse' }).click();
  await page.getByRole('button', { name: 'RGB displacement' }).click();
});

test('records the transformed picture into a playable file', async ({ page }) => {
  await openStudio(page, { mode: 'particle-universe' });
  await page.waitForTimeout(3000);
  await page.keyboard.press('r');
  await expect(page.getByRole('timer')).toHaveText('0:02');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Paused')).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('timer')).toHaveText('0:05');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('heading', { name: 'Your recording is ready' })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^reality-glitch-particle-universe-[\d-]+\.(mp4|webm)$/,
  );
  const file = await readFile(await download.path());
  const isMp4 = file.subarray(4, 8).toString() === 'ftyp';
  const isWebm = file.readUInt32BE(0) === 0x1a45dfa3;
  expect(download.suggestedFilename().endsWith('.mp4') ? isMp4 : isWebm).toBe(true);

  // Decode the file and look at a frame. In this mode the room is nearly black, in the
  // camera picture it is not, so a dark corner proves the effects were recorded.
  const frame = await page.locator('dialog video').evaluate(async (element) => {
    const video = element as HTMLVideoElement;
    while (video.currentTime < 1) await new Promise((r) => setTimeout(r, 100));
    const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight);
    const context = canvas.getContext('2d');
    context?.drawImage(video, 0, 0);
    const corner = context?.getImageData(0, 0, 200, 60).data ?? [];
    const middle = context?.getImageData(300, 100, 400, 400).data ?? [];
    const mean = (data: ArrayLike<number>) =>
      Array.from(data).reduce((a, b) => a + b, 0) / data.length - 63.75;
    return {
      width: video.videoWidth,
      height: video.videoHeight,
      corner: mean(corner),
      middle: mean(middle),
    };
  });
  expect(frame).toMatchObject({ width: 960, height: 540 });
  expect(frame.corner).toBeLessThan(18);
  expect(frame.middle).toBeGreaterThan(frame.corner);

  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('settings take effect and survive a reload', async ({ page }) => {
  await openStudio(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Reduce flashing' }).click();
  await page.getByRole('switch', { name: 'Show diagnostics' }).click();
  await expect(page.getByTestId('diagnostics')).toContainText('FPS');
  await page.getByRole('tab', { name: 'Layers' }).click();
  await page.getByRole('slider', { name: 'Pixelation' }).fill('70');
  await page.reload();
  await page.getByRole('tab', { name: 'Layers' }).click();
  await expect(page.getByRole('slider', { name: 'Pixelation' })).toHaveValue('70');
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('switch', { name: 'Reduce flashing' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('releases the camera when leaving, and never talks to another server', async ({ page }) => {
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { openTracks: tracks });
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await open(constraints);
      tracks.push(...stream.getTracks());
      return stream;
    };
  });
  const foreign: string[] = [];
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http') && host !== 'localhost:4173') foreign.push(request.url());
  });
  const liveTracks = () =>
    page.evaluate(
      () =>
        (window as unknown as { openTracks: MediaStreamTrack[] }).openTracks.filter(
          (track) => track.readyState === 'live',
        ).length,
    );

  await openStudio(page);
  await expect(page.getByText(/Tracking \d hand/)).toBeVisible();
  expect(await liveTracks()).toBe(1);
  await page.getByRole('link', { name: 'Reality Glitch' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your gestures.');
  expect(await liveTracks()).toBe(0);
  expect(foreign).toEqual([]);
});

test('recovers when the graphics context is lost', async ({ page }) => {
  await openStudio(page, { gesturesEnabled: false });
  await page.waitForTimeout(2000);
  const canvas = picture(page);
  await canvas.evaluate((element) => {
    const gl = (element as HTMLCanvasElement).getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    extension?.loseContext();
    setTimeout(() => extension?.restoreContext(), 1500);
  });
  await expect(page.getByText('The graphics card reset.')).toBeVisible();
  await expect(page.getByText('The graphics card reset.')).toBeHidden();
  await page.waitForTimeout(2000);
  expect(Math.max(...(await thumbnail(page)))).toBeGreaterThan(80);
});
