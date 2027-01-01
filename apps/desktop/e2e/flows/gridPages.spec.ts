import { expect, type Locator, type Page } from '@playwright/test';
import { dragTo } from '../support/dragTo';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

type PageParams = {
  readonly page: Page;
};

type CellParams = PageParams & {
  readonly id: string;
};

const cellOf = ({ page, id }: CellParams): Locator => page.locator(`[data-pane-cell="${id}"]`);

const rowOf = ({ page, id }: CellParams): Locator => page.locator(`[data-shell-rail-item="${id}"]`);

const dropOnTheRight = async ({ page, id }: CellParams): Promise<void> => {
  const main = await page.locator('[data-drawer-main]').first().boundingBox();
  if (main === null) {
    throw new Error('the page is not on screen');
  }
  await dragTo({
    page,
    from: rowOf({ page, id }),
    to: { x: main.x + main.width - 14, y: main.y + main.height / 2 },
  });
  await expect(page.locator('[data-drop-live]')).toHaveText(/^Right of /);
  await page.mouse.up();
};

test('keep the Board beside a session while its cards open there', async ({ page }) => {
  await openScene({ page, scene: 'grid-live&views=1&tools=' });
  await expect(page.locator('[data-pane-solo]:visible')).toHaveCount(1);

  await dropOnTheRight({ page, id: 'board' });
  const board = cellOf({ page, id: '@board' });
  await expect(board).toBeVisible();
  await expect(rowOf({ page, id: 'board' })).toHaveAttribute('aria-current', 'page');

  await board.getByRole('button', { name: /^Open Draft the payout delay notice/ }).click();

  await expect(page.locator('[data-pane-cell][data-pane-focused] h1')).toHaveText(
    'Draft the payout delay notice for the help center',
  );
  await expect(board).toBeVisible();
});

test('open the Board beside without a drag, and close it with a click', async ({ page }) => {
  await openScene({ page, scene: 'grid-live&views=1&tools=' });
  await rowOf({ page, id: 'board' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Open beside' }).click();
  await expect(cellOf({ page, id: '@board' })).toBeVisible();

  await page.getByRole('button', { name: 'Close Board' }).click();

  await expect(cellOf({ page, id: '@board' })).toHaveCount(0);
  await expect(page.locator('[data-pane-solo] h1')).toHaveText(
    'Stop retried webhooks posting a second credit',
  );
});

test('read an open mail while Team opens beside it', async ({ page }) => {
  await openScene({ page, scene: 'grid-places&cells=@mail' });
  await page
    .getByRole('button', { name: /^Open Nora Vale/ })
    .first()
    .click();
  const words = page.getByText('two invoices of last week are off by one cent after a refund');
  await expect(words).toBeVisible();

  await dropOnTheRight({ page, id: 'team' });
  const team = cellOf({ page, id: '@team' });
  await expect(team).toBeVisible();
  await expect(words).toBeVisible();

  await team.getByRole('button', { name: /^Open Nora Vale in #payments-api/ }).click();
  await expect(team.getByText('I can repeat it with')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(team.getByRole('heading', { name: 'Channels' })).toBeVisible();
  await expect(words).toBeVisible();
});

test('keep both pages when the window is too narrow for two', async ({ page }) => {
  await openScene({ page, scene: 'grid-places&cells=@mail,@team' });
  await expect(page.locator('[data-pane-cell]:visible')).toHaveCount(2);
  await cellOf({ page, id: '@mail' })
    .getByRole('button', { name: /^Open Nora Vale/ })
    .first()
    .click();
  await page.setViewportSize({ width: 1100, height: 760 });
  await expect(page.locator('[data-pane-cell]:visible')).toHaveCount(1);

  await page.getByRole('tab', { name: 'Team' }).click();
  await expect(cellOf({ page, id: '@team' })).toBeVisible();
  await page.getByRole('tab', { name: 'Mail' }).click();

  await expect(
    page.getByText('two invoices of last week are off by one cent after a refund'),
  ).toBeVisible();
});
