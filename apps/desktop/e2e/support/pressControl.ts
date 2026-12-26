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

const MAX_TABS = 80;

export const pressControl = async ({ page, step, control, pressWith }: Params): Promise<void> => {
  if (pressWith === 'mouse') {
    await page.mouse.move(control.x, control.y, { steps: 4 });
    await page.mouse.click(control.x, control.y);
    return;
  }
  let tabs = 0;
  while (tabs < MAX_TABS && (await outlinedControl({ page }))?.isFocused !== true) {
    await page.keyboard.press('Tab');
    tabs += 1;
  }
  const reached = await outlinedControl({ page });
  expect(
    reached?.isFocused,
    `step ${step.id}: "${control.name}" is not reached in ${MAX_TABS} presses of Tab`,
  ).toBe(true);
  await page.keyboard.press('Enter');
};
