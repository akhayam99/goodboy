import { expect, test, type Page } from '@playwright/test';
import type { DemoStep } from './demoStep';
import { pressControl, type PressWith } from './pressControl';
import { sidewaysScroll } from './sidewaysScroll';
import { stepLabelOf } from './stepLabelOf';
import { stepControl } from './stepControl';

type Params = {
  readonly page: Page;
  readonly steps: ReadonlyArray<DemoStep>;
  readonly pressWith?: PressWith;
};

export const walkDemo = async ({ page, steps, pressWith = 'mouse' }: Params): Promise<void> => {
  for (const step of steps) {
    await test.step(`${step.tick}: ${step.id}`, async () => {
      const control = await stepControl({ page, step });
      expect(await sidewaysScroll({ page }), `step ${step.id}: scrolls sideways`).toBe(0);
      await pressControl({ page, step, control, pressWith });
      const next =
        step.number === step.total
          ? page.getByRole('region', { name: 'Get Goodboy' })
          : page.getByText(stepLabelOf({ step: { ...step, number: step.number + 1 } }), {
              exact: true,
            });
      await expect(
        next,
        `step ${step.id}: the guide does not go on ${step.limitMs} ms after its press`,
      ).toBeVisible({ timeout: step.limitMs });
    });
  }
};
