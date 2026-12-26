import { expect, type Page } from '@playwright/test';
import type { DemoStep } from './demoStep';
import { outlinedControl, type OutlinedControl } from './outlinedControl';

export type PressWith = 'mouse' | 'keyboard';

type Params = {
  readonly page: Page;
  readonly step: DemoStep;
  readonly control: OutlinedControl;
  readonly pressWith: PressWith;
};

const FIRST_STEP_TABS = 80;
const FOCUS_LIMIT_MS = 2_000;

export const pressControl = async ({ page, step, control, pressWith }: Params): Promise<void> => {
  if (pressWith === 'mouse') {
    await page.mouse.move(control.x, control.y, { steps: 4 });
    await page.mouse.click(control.x, control.y);
    return;
  }
  let tabs = 0;
  while (
    step.number === 1 &&
    tabs < FIRST_STEP_TABS &&
    (await outlinedControl({ page }))?.isFocused !== true
  ) {
    await page.keyboard.press('Tab');
    tabs += 1;
  }
  await expect
    .poll(async () => (await outlinedControl({ page }))?.isFocused, {
      message: `step ${step.id}: "${control.name}" does not have the focus`,
      timeout: FOCUS_LIMIT_MS,
    })
    .toBe(true);
  await page.keyboard.press('Enter');
};
