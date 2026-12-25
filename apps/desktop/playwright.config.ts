import { defineConfig, devices } from '@playwright/test';

const PORT = 5381;
const externalUrl = process.env.GOODBOY_E2E_URL;
const isCi = process.env.CI !== undefined;
const isWebkit = process.env.GOODBOY_E2E_WEBKIT === '1';

const browser = isWebkit
  ? { name: 'webkit', use: { ...devices['Desktop Safari'] } }
  : { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } };

export default defineConfig({
  testDir: 'e2e',
  outputDir: '../../e2e-results/artifacts',
  globalSetup: './playwright.setup.ts',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: 0,
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: isCi
    ? [['list'], ['github'], ['html', { open: 'never', outputFolder: '../../e2e-results/report' }]]
    : [['list']],
  use: {
    baseURL: externalUrl ?? `http://127.0.0.1:${PORT}`,
    locale: 'en-US',
    timezoneId: 'Europe/Rome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ ...browser, use: { ...browser.use, viewport: { width: 1440, height: 900 } } }],
  webServer:
    externalUrl === undefined
      ? {
          command: `pnpm run build:e2e && pnpm exec vite preview --outDir dist-demo --host 127.0.0.1 --port ${PORT} --strictPort`,
          url: `http://127.0.0.1:${PORT}`,
          reuseExistingServer: !isCi,
          timeout: 180_000,
        }
      : undefined,
});
