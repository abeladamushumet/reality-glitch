import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const performer = path.resolve('tests/e2e/fixtures/performer.mjpeg');

/** Software rendering keeps results comparable between machines with and without a GPU. */
const GRAPHICS = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const launchOptions = (args: string[]) => ({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: [...GRAPHICS, ...args],
});

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 30_000 },
  // The models and the software renderer use every core, so parallel tests starve each other.
  workers: 1,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:4173',
    viewport: { width: 1440, height: 860 },
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'fake-camera',
      testIgnore: /no-camera/,
      use: {
        launchOptions: launchOptions([
          '--use-fake-ui-for-media-stream',
          '--use-fake-device-for-media-stream',
          `--use-file-for-fake-video-capture=${performer}`,
        ]),
      },
    },
    { name: 'no-camera', testMatch: /no-camera/, use: { launchOptions: launchOptions([]) } },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      port: 4173,
      timeout: 180_000,
      reuseExistingServer: true,
    },
    // Serves the source for the frame-by-frame harness, which is not part of the product.
    { command: 'npm run dev -- --port 4174 --strictPort', port: 4174, reuseExistingServer: true },
  ],
});
