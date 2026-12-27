import { expect, type Page } from '@playwright/test';

export const HARNESS = 'http://localhost:4174/tests/harness';

/** Collects anything that would show up red in the developer tools. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // MediaPipe reports routine start-up information through console.error.
    const isRoutine = /^(INFO|W\d{4}|I\d{4})|XNNPACK|gl_context|landmark_projection/.test(
      message.text(),
    );
    if (message.type() === 'error' && !isRoutine) errors.push(message.text());
  });
  return errors;
}

export async function openStudio(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript(
    (state) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('reality-glitch-settings', JSON.stringify({ state, version: 1 }));
    },
    { quality: 'minimal', ...settings },
  );
  await page.goto('/#/studio');
  await page.getByRole('button', { name: 'Turn on camera' }).click();
  await expect(page.getByText(/× \d+/).first()).toBeVisible();
}

export const picture = (page: Page) => page.getByRole('img', { name: 'Live picture' });

/** A 32 x 18 thumbnail of what is on screen, as brightness and colour values. */
export async function thumbnail(page: Page): Promise<number[]> {
  const image = (await picture(page).screenshot({ type: 'png' })).toString('base64');
  return page.evaluate(async (data) => {
    const element = new Image();
    element.src = `data:image/png;base64,${data}`;
    await element.decode();
    const canvas = new OffscreenCanvas(32, 18);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas');
    context.drawImage(element, 0, 0, 32, 18);
    return [...context.getImageData(0, 0, 32, 18).data].filter((_, i) => i % 4 !== 3);
  }, image);
}

/** Mean absolute difference between two thumbnails, 0 to 255. */
export const difference = (a: number[], b: number[]) =>
  a.reduce((sum, value, i) => sum + Math.abs(value - (b[i] ?? 0)), 0) / a.length;
