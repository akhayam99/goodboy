import { expect } from '@playwright/test';
import { demoSteps } from '../support/demoSteps';
import { openDemo } from '../support/openDemo';
import { test } from '../support/test';
import { walkDemo } from '../support/walkDemo';

const WIDE = { width: 1440, height: 900 };
const SMALL = { width: 1000, height: 628 };
const WALK_LIMIT_MS = 120_000;

test.describe('a visitor plays the whole demo', () => {
  test.setTimeout(WALK_LIMIT_MS);

  test.describe('in a wide window', () => {
    test.use({ viewport: WIDE });

    test('with a mouse, in dark', async ({ page }) => {
      await openDemo({ page });
      await walkDemo({ page, steps: demoSteps() });
      await expect(page.getByRole('region', { name: 'Get Goodboy' })).toBeVisible();
    });

    test('with a keyboard only', async ({ page }) => {
      await openDemo({ page });
      await walkDemo({ page, steps: demoSteps(), pressWith: 'keyboard' });
      await expect(page.getByRole('region', { name: 'Get Goodboy' })).toBeVisible();
    });
  });

  test.describe('in a small window', () => {
    test.use({ viewport: SMALL });

    test('with a mouse, in light', async ({ page }) => {
      await openDemo({ page, theme: 'light' });
      await walkDemo({ page, steps: demoSteps() });
      await expect(page.getByRole('region', { name: 'Get Goodboy' })).toBeVisible();
    });

    test('with reduced motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openDemo({ page });
      await walkDemo({ page, steps: demoSteps() });
      await expect(page.getByRole('region', { name: 'Get Goodboy' })).toBeVisible();
    });
  });
});
