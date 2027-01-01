import { expect, type Locator } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SMALL = { width: 1100, height: 760 };
const SMALLEST = { width: 1024, height: 700 };

const OPEN_ROW = '[data-session-row][aria-current="page"]';

const FADE_PX = 8;

type PlacesParams = {
  readonly places: Locator;
};

const hiddenPartOf = ({ places }: PlacesParams): Promise<number> =>
  places.locator(OPEN_ROW).evaluate((row, fade) => {
    const list = row.closest('[data-sidebar-scroll]');
    const view = Array.from(list?.querySelectorAll('div') ?? []).find(
      (element) => element.contains(row) && element.scrollHeight > element.clientHeight + 1,
    );
    if (view === undefined) {
      return 0;
    }
    const at = row.getBoundingClientRect();
    const box = view.getBoundingClientRect();
    const top = box.top + (view.scrollTop > 0 ? fade : 0);
    const isAtEnd = view.scrollTop + view.clientHeight >= view.scrollHeight - 1;
    const bottom = box.bottom - (isAtEnd ? 0 : fade);
    return Math.round(Math.max(0, top - at.top) + Math.max(0, at.bottom - bottom));
  }, FADE_PX);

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

  test(`read the whole row of the open session in a window of ${size.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openScene({ page, scene: 'stage-split-three', isPlayed: true });
    const places = page.getByRole('navigation', { name: 'Places' });

    await expect.poll(() => hiddenPartOf({ places })).toBe(0);
    await places.getByRole('button', { name: /^Fix the rounding drift/ }).press('Enter');
    await expect(places.locator(OPEN_ROW)).toContainText('Fix the rounding drift');
    await expect.poll(() => hiddenPartOf({ places })).toBe(0);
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

test('keep a workflow name off its step count on a narrow page', async ({ page }) => {
  await openScene({ page, scene: 'workflow-studio' });
  await page.setViewportSize({ width: 420, height: 760 });
  const rows = page.getByRole('button', { name: /^Open (Trace|Harden|Migrate)/ });
  await expect(rows).toHaveCount(3);
  const gaps = await rows.evaluateAll((found) =>
    found.map((row) => {
      const words = Array.from(row.querySelectorAll('span > span')).map((word) =>
        word.getBoundingClientRect(),
      );
      const steps = row.lastElementChild?.getBoundingClientRect().left ?? 0;
      return Math.round(steps - Math.max(...words.map((word) => word.right)));
    }),
  );
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
});
