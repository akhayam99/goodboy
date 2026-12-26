import { expect, type Page } from '@playwright/test';
import type { DemoStep } from './demoStep';
import { outlinedControl, type OutlinedControl } from './outlinedControl';

type Params = {
  readonly page: Page;
  readonly step: DemoStep;
};

type SpotParams = {
  readonly control: OutlinedControl | null;
};

const HINT_LIMIT_MS = 15_000;
const STILL_LIMIT_MS = 6_000;
const BOLD = /\*\*([^*]+)\*\*/;

const problemOf = ({ control }: SpotParams): string => {
  if (control === null) {
    return 'nothing is outlined';
  }
  if (control.isCovered) {
    return 'something covers the outlined control';
  }
  if (!control.isEnabled) {
    return `"${control.name}" is outlined and cannot be pressed`;
  }
  return 'ready';
};

export const stepControl = async ({ page, step }: Params): Promise<OutlinedControl> => {
  const note = page.getByRole('note', { name: 'Hint' });
  await expect(note, `step ${step.id}: no hint, so its control is not on the page`).toContainText(
    step.copy,
    {
      timeout: HINT_LIMIT_MS,
    },
  );
  await expect(
    page.getByRole('button', { name: 'Show control' }),
    `step ${step.id}: its control is off the screen`,
  ).toHaveCount(0);

  let previous: OutlinedControl | null = null;
  let current: OutlinedControl | null = null;
  await expect
    .poll(
      async () => {
        previous = current;
        current = await outlinedControl({ page });
        const isStill = previous?.x === current?.x && previous?.y === current?.y;
        return isStill ? problemOf({ control: current }) : 'the outlined control keeps moving';
      },
      { message: `step ${step.id}: its control`, timeout: STILL_LIMIT_MS, intervals: [80] },
    )
    .toBe('ready');
  const control = await outlinedControl({ page });
  if (control === null) {
    throw new Error(`step ${step.id}: its control went away`);
  }
  const [, word] = BOLD.exec(step.instruction) ?? [];
  if (word !== undefined) {
    expect(control.name, `step ${step.id}: the words and the outline name one control`).toContain(
      word,
    );
  }
  return control;
};
