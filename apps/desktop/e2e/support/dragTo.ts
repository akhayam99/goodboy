import type { Locator, Page } from '@playwright/test';

type Point = {
  readonly x: number;
  readonly y: number;
};

type Params = {
  readonly page: Page;
  readonly from: Locator;
  readonly to: Point;
};

const STEPS = 14;
const SHOWN_CELL = '[data-pane-solo]:visible, [data-pane-cell]:visible';

export const dragTo = async ({ page, from, to }: Params): Promise<void> => {
  await page.locator(SHOWN_CELL).first().waitFor();
  const box = await from.boundingBox();
  if (box === null) {
    throw new Error('the thing to drag is not on screen');
  }
  const start = { x: box.x + box.width * 0.7, y: box.y + Math.min(20, box.height / 2) };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: STEPS });
};
