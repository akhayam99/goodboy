import { expect } from '@playwright/test';
import { openDemo } from '../support/openDemo';
import { test } from '../support/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('a phone gets a page of its own, with a link for the computer', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.defineProperty(Navigator.prototype, 'share', { value: undefined });
  });
  await openDemo({ page });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);

  await page.getByRole('button', { name: /^Open on your/ }).tap();
  await expect(page.getByRole('status')).toHaveText(/Link copied|Select the link/);
});
