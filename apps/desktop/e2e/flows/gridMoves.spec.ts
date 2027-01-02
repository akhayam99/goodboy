import { expect, type Locator, type Page } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SLACK_PX = 2;
const GUTTER_PX = 8;

type PageParams = {
  readonly page: Page;
};

type MoveParams = PageParams & {
  readonly cell: Locator;
  readonly place: string;
};

type OpenParams = PageParams & {
  readonly views: number;
};

const toolOf = ({ page }: PageParams): Locator => page.locator('[data-pane-guest="terminal"]');

const moveTo = async ({ page, cell, place }: MoveParams): Promise<void> => {
  await cell.getByRole('button', { name: /^More/ }).click();
  await page.getByRole('menuitem', { name: 'Move', exact: true }).click();
  await page.getByRole('menuitemradio', { name: place, exact: true }).click();
};

const openWithToolOnLeft = async ({ page, views }: OpenParams): Promise<void> => {
  await openScene({ page, scene: `grid-live&views=${views}&tools=terminal` });
  const docked = page.locator('[data-dock-pane="terminal"]');
  await expect(docked).toBeVisible();
  await moveTo({ page, cell: docked, place: 'Left' });
  await expect(toolOf({ page })).toBeVisible();
};

for (const { place, size } of [
  { place: 'Left', size: 'width' },
  { place: 'Top', size: 'height' },
] as const) {
  test(`fill the page after the menu moves the Terminal to the ${place.toLowerCase()}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openScene({ page, scene: 'grid-live&views=1&tools=terminal' });
    const docked = page.locator('[data-dock-pane="terminal"]');
    await expect(docked).toBeVisible();
    await moveTo({ page, cell: docked, place });
    await expect(toolOf({ page })).toBeVisible();
    await page.waitForTimeout(700);

    const whole = await page.locator('[data-stage-surfaces]').boundingBox();
    const tool = await toolOf({ page }).boundingBox();
    const session = await page.locator('[data-pane-cell]:visible').boundingBox();
    const filled = (tool?.[size] ?? 0) + (session?.[size] ?? 0);
    expect(Math.abs(filled - (whole?.[size] ?? 0))).toBeLessThanOrEqual(GUTTER_PX + SLACK_PX);
    const other = size === 'width' ? 'height' : 'width';
    expect(Math.abs((tool?.[other] ?? 0) - (whole?.[other] ?? 0))).toBeLessThanOrEqual(SLACK_PX);
  });
}

test('show the other session when one closes beside a tool', async ({ page }) => {
  await page.setViewportSize({ width: 1728, height: 1000 });
  await openWithToolOnLeft({ page, views: 2 });
  const cells = page.locator('[data-pane-cell]:visible');
  await expect(cells).toHaveCount(2);

  await cells
    .first()
    .getByRole('button', { name: /^Close/ })
    .first()
    .click();

  await expect(cells).toHaveCount(1);
  await expect(cells.first().getByRole('heading', { level: 1 })).toBeVisible();
  await expect(toolOf({ page })).toBeVisible();
});

test('keep the keys out of the shell when the Board opens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await openWithToolOnLeft({ page, views: 1 });
  await page.locator('[data-pane-cell]:visible').getByRole('tab', { name: 'Overview' }).click();
  await page.locator('[data-shell-rail-item="board"]').click();

  const shell = page.getByRole('textbox', { name: 'Terminal input' });
  await expect(shell).toBeAttached();
  await page.waitForTimeout(600);
  await expect(shell).not.toBeFocused();
});

test('walk the row of names with the arrow keys', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await openWithToolOnLeft({ page, views: 1 });
  await page.setViewportSize({ width: 900, height: 760 });
  const names = page.locator('[data-stage-strip]');
  await expect(names).toBeVisible();
  await names.getByRole('tab').last().click();
  await expect(toolOf({ page })).toBeHidden();

  await page.keyboard.press('ArrowLeft');
  await expect(toolOf({ page })).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-pane-cell]:visible')).toHaveCount(1);
});
