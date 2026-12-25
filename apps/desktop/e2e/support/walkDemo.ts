import { expect, test, type Page } from '@playwright/test';
import type { DemoStep } from './demoStep';
import { pressControl, type PressWith } from './pressControl';
import { sidewaysScroll } from './sidewaysScroll';
import { stepControl } from './stepControl';

type Params = {
  readonly page: Page;
  readonly steps: ReadonlyArray<DemoStep>;
  readonly pressWith?: PressWith;
};

const RESULT_LIMIT_MS = 8_000;

export const walkDemo = async ({ page, steps, pressWith = 'mouse' }: Params): Promise<void> => {
  for (const step of steps) {
    await test.step(`${step.tick}: ${step.id}`, async () => {
      const control = await stepControl({ page, step });
      expect(await sidewaysScroll({ page }), `step ${step.id}: scrolls sideways`).toBe(0);
      await pressControl({ page, step, control, pressWith });
      await expect(
        page.getByText(step.result, { exact: true }),
        `step ${step.id}: no result ${RESULT_LIMIT_MS} ms after its press`,
      ).toBeVisible({ timeout: RESULT_LIMIT_MS });
    });
  }
};
