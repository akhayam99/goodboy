import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SMALL = { width: 1100, height: 760 };
const SMALLEST = { width: 1024, height: 700 };

for (const size of [SMALL, SMALLEST]) {
  test(`reach every page of Settings in a window of ${size.width} px`, async ({ page }) => {
    await page.setViewportSize(size);
    await openScene({ page, scene: 'settings-app' });
    const title = page.getByRole('heading', { name: 'Look and alerts', level: 1 });
    await expect(title).toBeVisible();
    const showPages = page.getByRole('button', { name: /^Show settings pages/ });
    if (await showPages.isVisible()) {
      await showPages.click();
    }
    const pages = page.getByRole('navigation', { name: 'Settings pages' });
    await pages.getByRole('button', { name: 'Look and alerts' }).click({ timeout: 3_000 });
    await pages.getByRole('button', { name: 'Voice and meetings' }).click({ timeout: 3_000 });
    await expect(page.getByRole('heading', { name: 'Voice and meetings', level: 1 })).toBeVisible();
  });

  test(`keep Settings in reach with pinned sessions in a window of ${size.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openScene({ page, scene: 'stage-split-three', isPlayed: true });
    const places = page.getByRole('navigation', { name: 'Places' });
    for (const name of ['Settings', 'Robin Hale']) {
      await expect(places.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    }
    await expect(places.getByRole('button', { name: /^Draft the payout delay/ })).toBeInViewport();
  });
}

test('read how far a fix run is beside an open comment', async ({ page }) => {
  await openScene({ page, scene: 'branch-narrow' });
  const count = page.getByRole('button', { name: /^Open transcript/ }).first();
  const stop = page.getByRole('button', { name: /^Stop fixing/ });
  await expect(stop).toBeVisible();
  const room = await count.evaluate((button) => button.scrollWidth - button.clientWidth);
  expect(room).toBeLessThanOrEqual(1);
});

test('give a field the room it needs beside an open panel', async ({ page }) => {
  await openScene({ page, scene: 'hero-desk' });
  await page.getByRole('button', { name: 'Robin Hale', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeInViewport({ ratio: 1 });
});
