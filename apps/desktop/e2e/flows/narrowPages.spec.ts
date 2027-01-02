import { expect, type Page } from '@playwright/test';
import { boxCollisions } from '../support/boxCollisions';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const PAGE_WIDTHS = [464, 520, 720];

const WIDEST_DATE = new Date('2026-05-26T10:00:00');

const CHIPS_AND_BUTTONS = '.text-chip, button:not(.absolute)';

type OpenParams = {
  readonly page: Page;
  readonly scene: string;
  readonly width: number;
};

const openAtPageWidth = async ({ page, scene, width }: OpenParams): Promise<void> => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await openScene({ page, scene });
  const sheet = page.locator('[data-studio-frame]');
  await expect(sheet).toBeVisible();
  const around = 1100 - (await sheet.evaluate((element) => element.clientWidth));
  await page.setViewportSize({ width: width + around, height: 900 });
  await expect.poll(() => sheet.evaluate((element) => element.clientWidth)).toBe(width);
};

for (const width of PAGE_WIDTHS) {
  test(`keep the date of a mail off its button at ${width} px`, async ({ page }) => {
    await openAtPageWidth({ page, scene: 'mail-home', width });
    const rows = page.locator('[data-mail-row]');
    await expect(rows.first()).toBeVisible();

    for (const row of await rows.all()) {
      expect(await boxCollisions({ inside: row, selector: CHIPS_AND_BUTTONS })).toEqual([]);
    }
  });

  test(`keep every control of the Calendar head on the page at ${width} px`, async ({ page }) => {
    await page.clock.setSystemTime(WIDEST_DATE);
    await openAtPageWidth({ page, scene: 'calendar-week', width });
    const head = page.locator('[data-page="calendar"]');
    await expect(head.getByRole('button', { name: 'Today', exact: true })).toBeVisible();

    const sheet = page.locator('[data-studio-frame]');
    const selector = '[data-page-header] button, [data-page-header] h1';
    expect(await boxCollisions({ inside: sheet, selector })).toEqual([]);
    const title = head.getByRole('heading', { name: 'Calendar' });
    expect(await title.evaluate((word) => word.scrollWidth - word.clientWidth)).toBe(0);
  });
}
