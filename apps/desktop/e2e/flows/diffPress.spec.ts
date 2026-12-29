import { expect, type Locator, type Page } from '@playwright/test';
import { openScene } from '../support/openScene';
import { pressLikeMac } from '../support/pressLikeMac';
import { pressReady } from '../support/pressReady';
import { test } from '../support/test';

const COMMENT = 'Name the account in the assertion message.';

type PageParams = {
  readonly page: Page;
};

type GridParams = {
  readonly grid: Locator;
};

const linesOf = ({ grid }: GridParams): Locator =>
  grid.getByRole('button', { name: /^Comment on new line/ });

const openLowGrid = async ({ page }: PageParams): Promise<Locator> => {
  await page.setViewportSize({ width: 1440, height: 520 });
  await pressLikeMac({ page });
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('tab', { name: /^Changes/ }).click();
  const grid = page.getByRole('grid').first();
  await linesOf({ grid })
    .last()
    .evaluate((line) => line.scrollIntoView({ block: 'center' }));
  await expect(linesOf({ grid }).first()).not.toBeInViewport();
  return grid;
};

for (const name of ['Add comment', 'Fix now']) {
  test(`press ${name} once with the top of the file out of view`, async ({ page }) => {
    const grid = await openLowGrid({ page });
    await pressReady({ control: linesOf({ grid }).last() });
    await page.getByRole('textbox', { name: /^Comment on/ }).fill(COMMENT);
    await pressReady({ control: page.getByRole('button', { name }) });

    const comment = page.getByRole('article', { name: 'Comment from You' });
    await expect(comment).toHaveCount(1);
    await expect(comment).toContainText(COMMENT);
    await expect(page.getByRole('textbox', { name: /^Comment on/ })).toHaveCount(0);
    await expect(linesOf({ grid }).first()).not.toBeInViewport();
  });
}

test('press a comment button that waits for words and keep the place', async ({ page }) => {
  const grid = await openLowGrid({ page });
  await pressReady({ control: linesOf({ grid }).last() });
  const button = page.getByRole('button', { name: 'Add comment' });
  await expect(button).toBeDisabled();
  const box = await button.boundingBox();
  await page.mouse.click((box?.x ?? 0) + 10, (box?.y ?? 0) + 10);

  await expect(linesOf({ grid }).first()).not.toBeInViewport();
  await expect(grid.locator('[data-gutter]:focus')).toHaveCount(0);
});

test('press Show all lines once with the top of the file out of view', async ({ page }) => {
  const grid = await openLowGrid({ page });
  const gaps = grid.getByRole('button', { name: 'Show all lines' });
  const count = await gaps.count();
  await pressReady({ control: gaps.last() });

  await expect(gaps).toHaveCount(count - 1);
  await expect(linesOf({ grid }).first()).not.toBeInViewport();
});

test('press the code and keep the place, then move to a line with an arrow', async ({ page }) => {
  const grid = await openLowGrid({ page });
  const line = await linesOf({ grid }).last().boundingBox();
  await page.mouse.click((line?.x ?? 0) + 400, (line?.y ?? 0) + 8);
  await expect(grid).toBeFocused();
  await expect(linesOf({ grid }).first()).not.toBeInViewport();

  await page.keyboard.press('ArrowDown');
  await expect(linesOf({ grid }).first()).toBeFocused();
});

test('keep the old file name of a renamed file when its folders have no room', async ({ page }) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('tab', { name: /^Changes/ }).click();
  const path = page
    .getByRole('treeitem', { name: /from src\/ledger\/client\.ts/ })
    .locator('[data-middle-cut]')
    .last();
  const isNameShown = await path.evaluate((element) => {
    const frame = element.parentElement;
    if (frame === null) {
      return false;
    }
    frame.style.width = '80px';
    return element.getBoundingClientRect().top < frame.getBoundingClientRect().bottom - 1;
  });
  expect(isNameShown).toBe(true);
});
