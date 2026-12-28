import { expect, type Locator, type Page } from '@playwright/test';
import { coveredNames } from '../support/coveredNames';
import { test } from '../support/test';

const DRAGGED = 'sidebar-drag-open-1';
const FIRST_PIN = 'sidebar-drag-pin-1';
const STEP_PX = 6;

type PageParams = {
  readonly page: Page;
};

type SceneParams = PageParams & {
  readonly pins: number;
  readonly open: number;
};

type RowParams = PageParams & {
  readonly id: string;
};

const openSidebar = async ({ page, pins, open }: SceneParams): Promise<void> => {
  await page.goto(`/?scene=sidebar-drag&pins=${pins}&open=${open}`);
  await expect(page.locator('[data-session-row="open"]').first()).toBeVisible();
};

const rowOf = ({ page, id }: RowParams): Locator =>
  page.locator(`[data-shell-rail] [data-row="${id}"]`);

const pinsOf = ({ page }: PageParams): Promise<ReadonlyArray<string | null>> =>
  page
    .locator('[data-session-row="pinned"]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-row')));

const middleOf = async ({ page, id }: RowParams): Promise<number> => {
  const box = await rowOf({ page, id }).boundingBox();
  return box === null ? 0 : box.y + box.height / 2;
};

test('a session moves to Pinned and covers no name on the way', async ({ page }) => {
  await openSidebar({ page, pins: 3, open: 6 });
  const from = await middleOf({ page, id: DRAGGED });
  const to = await middleOf({ page, id: FIRST_PIN });
  await page.mouse.move(70, from);
  await page.mouse.down();

  for (let y = from; y > to; y -= STEP_PX) {
    await page.mouse.move(70, y);
    expect(await coveredNames({ page }), `the pointer at ${y}`).toEqual([]);
  }
  await page.mouse.move(70, to);
  expect(await coveredNames({ page })).toEqual([]);
  await expect(page.locator('[data-row-lift-word]')).toHaveText('Pin');
  await page.mouse.up();

  await expect(page.locator('[data-row-lift]')).toHaveCount(0);
  expect((await pinsOf({ page })).slice(0, 2)).toEqual([DRAGGED, FIRST_PIN]);
});

test('Escape puts every row back', async ({ page }) => {
  await openSidebar({ page, pins: 3, open: 6 });
  const before = await pinsOf({ page });
  const from = await middleOf({ page, id: DRAGGED });
  const to = await middleOf({ page, id: FIRST_PIN });
  await page.mouse.move(70, from);
  await page.mouse.down();
  await page.mouse.move(70, to, { steps: 8 });
  await expect(page.locator('[data-session-row="pinned"][data-row-slot]')).toHaveCount(1);

  await page.keyboard.press('Escape');

  await expect(page.locator('[data-row-lift]')).toHaveCount(0);
  await expect(page.locator('[data-row-slot]')).toHaveCount(0);
  expect(await pinsOf({ page })).toEqual(before);
  await page.mouse.up();
  expect(await pinsOf({ page })).toEqual(before);
});

test('a long list of pins scrolls under the row held near its end', async ({ page }) => {
  await openSidebar({ page, pins: 14, open: 40 });
  const viewport = page.locator('[data-sidebar-section="Pinned"] [data-scroll-viewport]');
  const box = await viewport.boundingBox();
  const from = await middleOf({ page, id: FIRST_PIN });
  await page.mouse.move(70, from);
  await page.mouse.down();
  await page.mouse.move(70, (box?.y ?? 0) + (box?.height ?? 0) - 4, { steps: 8 });

  await expect
    .poll(() => viewport.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
    .toBeLessThan(2);
  await page.mouse.up();

  await expect(page.locator('[data-row-lift]')).toHaveCount(0);
  const pins = await pinsOf({ page });
  expect(pins).toHaveLength(14);
  expect(pins.indexOf(FIRST_PIN)).toBeGreaterThan(11);
});
