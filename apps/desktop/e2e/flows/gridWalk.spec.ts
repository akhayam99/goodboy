import { expect, type Locator, type Page } from '@playwright/test';
import { gridFaultsOf } from '../support/gridFaultsOf';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SEEDS = (process.env.GRID_WALK_SEEDS ?? '5,21').split(',').map(Number);
const STEPS = Number(process.env.GRID_WALK_STEPS ?? '16');
const SCENE = process.env.GRID_WALK_SCENE ?? 'grid-live&views=2&tools=terminal,browser';
const DOORS = (process.env.GRID_WALK_DOORS ?? 'board,inbox,chat,mail,team,calendar').split(',');
const REACH_MS = 1_500;
const TOOL_CELLS = '[data-pane-guest], [data-dock-pane], [data-dock-bottom-pane]';
const SIZES = [
  { width: 1728, height: 1000 },
  { width: 1440, height: 860 },
  { width: 1280, height: 800 },
  { width: 1100, height: 760 },
];

type WalkParams = {
  readonly page: Page;
  readonly pick: (below: number) => number;
};

type PickParams = {
  readonly from: Locator;
  readonly pick: WalkParams['pick'];
};

const seededOf = (seed: number): WalkParams['pick'] => {
  let value = seed;
  return (below) => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return Math.floor((value / 2147483648) * below);
  };
};

const oneOf = async ({ from, pick }: PickParams): Promise<Locator | null> => {
  const shown = from.filter({ visible: true });
  const count = await shown.count();
  return count === 0 ? null : shown.nth(pick(count));
};

type PressParams = {
  readonly target: Locator | null;
  readonly name: string;
  readonly isBeside?: boolean;
};

const press = async ({ target, name, isBeside = false }: PressParams): Promise<string> => {
  if (target === null) {
    return `no way to ${name}`;
  }
  const isPressed = await target
    .click({ timeout: REACH_MS, ...(isBeside && { modifiers: ['Alt'] }) })
    .then(
      () => true,
      () => false,
    );
  return isPressed ? name : `out of reach: ${name}`;
};

const moveTool = async ({ page, pick }: WalkParams): Promise<string> => {
  const tool = await oneOf({ from: page.locator(TOOL_CELLS), pick });
  const menu = tool?.getByRole('button', { name: /^More/ }).first();
  if (menu === undefined || (await menu.count()) === 0) {
    return 'nothing to move';
  }
  if ((await press({ target: menu, name: 'open the menu' })) !== 'open the menu') {
    return 'out of reach: a menu';
  }
  const move = page.getByRole('menuitem', { name: 'Move', exact: true }).last();
  if ((await move.count()) === 0) {
    await page.keyboard.press('Escape');
    return 'no Move here';
  }
  await move.click();
  const place = await oneOf({ from: page.getByRole('menuitemradio'), pick });
  const name = (await place?.textContent()) ?? '';
  await place?.click();
  await page.keyboard.press('Escape');
  return `move to ${name}`;
};

const WALK: ReadonlyArray<(params: WalkParams) => Promise<string>> = [
  moveTool,
  moveTool,
  async ({ page, pick }) => {
    const row = await oneOf({ from: page.locator('[data-session-row]'), pick });
    return press({ target: row, name: 'open a session' });
  },
  async ({ page, pick }) => {
    const row = await oneOf({ from: page.locator('[data-session-row]'), pick });
    return press({ target: row, name: 'open a session beside', isBeside: true });
  },
  async ({ page, pick }) => {
    const close = await oneOf({
      from: page.locator('[data-stage-surfaces]').getByRole('button', { name: 'Close session' }),
      pick,
    });
    return press({ target: close, name: 'close a session' });
  },
  async ({ page, pick }) => {
    const tool = await oneOf({
      from: page
        .locator('[data-footer-tools]')
        .getByRole('button', { name: /^(Terminal|Browser)/ }),
      pick,
    });
    return press({ target: tool, name: 'press a tool in the footer' });
  },
  async ({ page, pick }) => {
    const door = DOORS[pick(DOORS.length)] ?? 'board';
    const target = page.locator(`[data-shell-rail-item="${door}"]`);
    return press({ target, name: `open ${door}` });
  },
  async ({ page, pick }) => {
    const door = DOORS[pick(DOORS.length)] ?? 'board';
    const target = page.locator(`[data-shell-rail-item="${door}"]`);
    return press({ target, name: `open ${door} beside`, isBeside: true });
  },
  async ({ page, pick }) => {
    const close = await oneOf({
      from: page.getByRole('button', { name: /^Close (Board|Tasks|Chat|Mail|Team|Calendar)$/ }),
      pick,
    });
    return press({ target: close, name: 'close a page' });
  },
  async ({ page, pick }) => {
    const size = SIZES[pick(SIZES.length)];
    if (size !== undefined) {
      await page.setViewportSize(size);
    }
    return `window ${size?.width ?? ''}`;
  },
  async ({ page }) => {
    await page.keyboard.press('ControlOrMeta+z');
    return 'undo';
  },
];

for (const seed of SEEDS) {
  test(`hold the grid together over a walk of random clicks, seed ${seed}`, async ({ page }) => {
    test.setTimeout(STEPS * 8_000);
    const pick = seededOf(seed);
    await page.setViewportSize({ width: 1728, height: 1000 });
    await openScene({ page, scene: SCENE });
    await expect(page.locator('[data-pane-cell]:visible').first()).toBeVisible({ timeout: 40_000 });
    const trail: Array<string> = [];

    for (let count = 0; count < STEPS; count += 1) {
      const step = WALK[pick(WALK.length)];
      trail.push((await step?.({ page, pick })) ?? '');
      await expect
        .poll(() => gridFaultsOf({ page }), {
          message: `step ${count}, after ${trail.slice(-5).join(' > ')}`,
          timeout: 4_000,
        })
        .toEqual([]);
    }
  });
}
