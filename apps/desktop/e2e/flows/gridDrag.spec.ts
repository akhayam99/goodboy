import { expect, type Locator, type Page } from '@playwright/test';
import { dragTo } from '../support/dragTo';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SLACK_PX = 2;

type GridParams = {
  readonly page: Page;
  readonly views: number;
};

type CellParams = {
  readonly cell: Locator;
};

const openGrid = async ({ page, views }: GridParams): Promise<Locator> => {
  await openScene({ page, scene: `grid-live&views=${views}&tools=terminal` });
  const terminal = page.locator('[data-dock-pane="terminal"]');
  await expect(terminal).toBeVisible();
  return terminal;
};

const boxOf = async ({ cell }: CellParams) => {
  const box = await cell.boundingBox();
  if (box === null) {
    throw new Error('the cell is not on screen');
  }
  return box;
};

const SIDES = [
  { side: 'left', label: /^Left of / },
  { side: 'top', label: /^Over / },
] as const;

for (const { side, label } of SIDES) {
  test(`land the Terminal on the ${side} of one session where the drag showed it`, async ({
    page,
  }) => {
    const terminal = await openGrid({ page, views: 1 });
    const main = await boxOf({ cell: page.locator('[data-drawer-main]') });
    const edge =
      side === 'left'
        ? { x: main.x + 12, y: main.y + main.height / 2 }
        : { x: main.x + main.width / 2, y: main.y + 12 };

    await dragTo({ page, from: terminal, to: edge });
    await expect(page.locator('[data-drop-live]')).toHaveText(label);
    await expect(terminal).toHaveAttribute('data-dock-landed', '');
    await page.waitForTimeout(400);
    const shown = await boxOf({ cell: terminal });
    await page.mouse.up();

    const placed = page.locator('[data-pane-guest="terminal"]');
    await expect(placed).toBeVisible();
    const landed = await boxOf({ cell: placed });
    const session = await boxOf({ cell: page.locator('[data-pane-cell]') });
    expect(Math.abs(landed.width - shown.width)).toBeLessThanOrEqual(SLACK_PX);
    expect(Math.abs(landed.height - shown.height)).toBeLessThanOrEqual(SLACK_PX);
    expect(Math.abs(landed.x - shown.x)).toBeLessThanOrEqual(SLACK_PX);
    if (side === 'left') {
      expect(session.x).toBeGreaterThan(landed.x + landed.width);
    } else {
      expect(session.y).toBeGreaterThan(landed.y + landed.height);
    }
  });
}

test('keep both sessions on the page when the Terminal passes one of them on its way under', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1728, height: 1000 });
  const terminal = await openGrid({ page, views: 2 });
  const main = await boxOf({ cell: page.locator('[data-drawer-main]') });
  const foot = { x: main.x + main.width / 2, y: main.y + main.height - 10 };

  await dragTo({ page, from: terminal, to: { x: foot.x, y: foot.y - 90 } });
  await page.waitForTimeout(200);
  await page.mouse.move(foot.x, foot.y, { steps: 4 });
  await page.waitForTimeout(400);
  await page.mouse.up();

  await expect(page.locator('[data-dock-bottom-pane="terminal"]')).toBeVisible();
  const page2 = await boxOf({ cell: page.locator('[data-drawer-main]') });
  for (const cell of await page.locator('[data-pane-cell]').all()) {
    await expect
      .poll(async () => {
        const box = await boxOf({ cell });
        return box.x + box.width;
      })
      .toBeLessThanOrEqual(page2.x + page2.width + SLACK_PX);
  }
});

test('fill the page with the session in use after a drop that leaves too little room for all', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  const terminal = await openGrid({ page, views: 3 });
  const main = await boxOf({ cell: page.locator('[data-drawer-main]') });

  await dragTo({
    page,
    from: terminal,
    to: { x: main.x + main.width / 2, y: main.y + main.height - 12 },
  });
  await page.waitForTimeout(400);
  await page.mouse.up();

  await expect(page.locator('[data-dock-bottom-pane="terminal"]')).toBeVisible();
  const whole = await boxOf({ cell: page.locator('[data-drawer-main]') });
  await expect
    .poll(async () => (await boxOf({ cell: page.locator('[data-pane-cell]:visible') })).width)
    .toBe(whole.width);
});

test('open a tool from the bar on the left of the page in one drag', async ({ page }) => {
  await openScene({ page, scene: 'grid-live&views=1&tools=' });
  const main = await boxOf({ cell: page.locator('[data-drawer-main]') });
  const browser = page.locator('[data-footer-tools]').getByRole('button', { name: /^Browser/ });

  await dragTo({ page, from: browser, to: { x: main.x + 12, y: main.y + main.height / 2 } });
  await page.waitForTimeout(200);
  await page.mouse.up();

  await expect(page.locator('[data-pane-guest="browser"]')).toBeVisible();
});

test('move the Terminal around the page with clicks only', async ({ page }) => {
  const docked = await openGrid({ page, views: 1 });
  const placed = page.locator('[data-pane-guest="terminal"]');
  const moveFrom = async ({ cell, place }: CellParams & { readonly place: string }) => {
    await cell.getByRole('button', { name: /^More/ }).click();
    await page.getByRole('menuitem', { name: 'Move', exact: true }).click();
    await page.getByRole('menuitemradio', { name: place, exact: true }).click();
  };

  await moveFrom({ cell: docked, place: 'Left' });
  await expect(placed).toBeVisible();
  await moveFrom({ cell: placed, place: 'Top' });
  await expect
    .poll(async () => (await boxOf({ cell: placed })).width)
    .toBe((await boxOf({ cell: page.locator('[data-drawer-main]') })).width);
  await moveFrom({ cell: placed, place: 'Right' });
  await expect(docked).toBeVisible();
});

test('name the cells that do not fit in a narrow window', async ({ page }) => {
  await openScene({ page, scene: 'grid-live&views=2&tools=' });
  await expect(page.locator('[data-pane-cell]')).toHaveCount(2);
  await page.setViewportSize({ width: 1024, height: 700 });

  const names = page.getByRole('tablist', { name: 'Open on this page' }).getByRole('tab');
  await expect(names).toHaveCount(2);
  await expect(page.locator('[data-pane-cell]:visible')).toHaveCount(1);
  const second = await names.nth(1).textContent();
  await names.nth(1).click();
  await expect(page.locator('[data-pane-cell]:visible h1')).toHaveText(second ?? '');
});
