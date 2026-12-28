import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { rowCollisions } from '../support/rowCollisions';
import { test } from '../support/test';

const WIDTHS = [1440, 1100, 900, 760];

const LONG_NAME = 'hl/split-settlement-reconcile-per-market';

const NAME_FLOOR_PX = 160;

for (const width of WIDTHS) {
  test(`keep every long branch name inside its own cell at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openScene({ page, scene: 'overview-calm-long', isPlayed: true });
    const row = page.getByRole('button', { name: new RegExp(`^${LONG_NAME}, notify-relay`) });
    await expect(row).toHaveAccessibleName(/12345 added, 9876 removed/);

    expect(await rowCollisions({ page, list: 'Branches' })).toEqual([]);

    const name = row.locator('[data-branch-name]');
    await expect(name).toBeVisible();
    const boxes = await row.locator('[data-list-grid-cell="branch"]').evaluate((cell) => {
      const boxOf = (selector: string) => cell.querySelector(selector)?.getBoundingClientRect();
      return {
        cellRight: cell.getBoundingClientRect().right,
        nameWidth: boxOf('[data-branch-name]')?.width ?? 0,
        nameRight: boxOf('[data-branch-name]')?.right ?? 0,
        dotLeft: boxOf('[data-branch-new]')?.left ?? 0,
        dotRight: boxOf('[data-branch-new]')?.right ?? 0,
      };
    });
    expect(boxes.nameWidth).toBeGreaterThan(NAME_FLOOR_PX);
    expect(boxes.dotLeft).toBeGreaterThanOrEqual(boxes.nameRight);
    expect(boxes.dotRight).toBeLessThanOrEqual(boxes.cellRight + 1);
  });
}

test('give a branch name its start with dots when its end has no room', async ({ page }) => {
  await openScene({ page, scene: 'overview-calm-long', isPlayed: true });
  const name = page
    .getByRole('button', { name: new RegExp(`^${LONG_NAME}, notify-relay`) })
    .locator('[data-branch-name]');
  await expect(name).toBeVisible();

  const shownAt = (width: number) =>
    name.evaluate((element, px) => {
      element.style.width = `${px}px`;
      const frame = element.getBoundingClientRect();
      const cut = element.querySelector('[data-middle-cut]')?.getBoundingClientRect();
      const whole = element.querySelector('[data-whole]')?.getBoundingClientRect();
      const [head] = element.querySelectorAll('[data-middle-cut] > *');
      return {
        isEndShown: cut !== undefined && cut.top < frame.bottom - 1,
        startWidth: whole?.width ?? 0,
        isHeadCut: head !== undefined && head.scrollWidth > head.clientWidth,
        height: frame.height,
      };
    }, width);

  const whole = await shownAt(400);
  expect(whole).toMatchObject({ isEndShown: true, isHeadCut: false });
  expect(whole.startWidth).toBeLessThan(1);

  const middle = await shownAt(200);
  expect(middle).toMatchObject({ isEndShown: true, isHeadCut: true });
  expect(middle.startWidth).toBeLessThan(1);

  const start = await shownAt(100);
  expect(start.isEndShown).toBe(false);
  expect(start.startWidth).toBeCloseTo(100, 0);
  expect(start.height).toBe(whole.height);
});
