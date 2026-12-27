import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers';

test('does not touch the camera until asked', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => {
      document.title = 'camera requested';
      return Promise.reject(new DOMException('', 'NotAllowedError'));
    };
  });
  await page.goto('/');
  await page.goto('/#/studio');
  await expect(page.getByRole('heading', { name: 'The camera is off' })).toBeVisible();
  await expect(page).not.toHaveTitle('camera requested');
});

test('explains what to do when there is no camera', async ({ page }) => {
  await page.goto('/#/setup');
  await page.getByRole('button', { name: 'Turn on camera' }).click();
  await expect(page.getByRole('alert')).toContainText('No camera found');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled();
});

test('explains what to do when permission is denied (mocked denial)', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/#/setup');
  await page.getByRole('button', { name: 'Turn on camera' }).click();
  await expect(page.getByRole('alert')).toContainText('Camera access is blocked');
});

test('works without a camera through the sample clip', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#/studio');
  await page.getByRole('button', { name: 'Use the sample clip' }).click();
  await expect(page.getByText('Sample clip, not a camera')).toBeVisible();
  await expect(page.getByText(/Tracking \d hand/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('says so when the models cannot be loaded, and keeps the effects usable', async ({ page }) => {
  await page.route('**/models/*', (route) => route.abort());
  await page.goto('/#/studio');
  await page.getByRole('button', { name: 'Use the sample clip' }).click();
  await expect(page.getByText('Hand tracking failed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  await page.getByRole('button', { name: 'Freeze' }).click();
  await expect(page.getByText('Frozen. Open your palm or press F')).toBeVisible();
});

test('explains itself without WebGL 2', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return type === 'webgl2' ? null : Reflect.apply(original, this, [type]);
    } as typeof original;
  });
  await page.goto('/#/studio');
  await expect(page.getByRole('alert')).toContainText('no WebGL 2');
});

for (const [device, width, height] of [
  ['phone', 390, 844],
  ['tablet', 820, 1180],
] as const) {
  test(`fits a ${device} without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const route of ['', '#/setup', '#/calibrate', '#/studio']) {
      await page.goto(`/${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, route || 'landing').toBeLessThanOrEqual(0);
    }
  });
}

test('can be used with the keyboard alone', async ({ page }) => {
  await page.goto('/#/studio');
  await page.getByRole('tab', { name: 'Mode' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Layers' })).toBeFocused();
  await expect(page.getByRole('slider', { name: 'Pixelation' })).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByRole('button', { name: 'Matrix Mode' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
