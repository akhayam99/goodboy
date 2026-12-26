import { expect, type Page } from '@playwright/test';
import type { DemoStep } from './demoStep';
import { stepLabelOf } from './stepLabelOf';
import { outlinedControl, type OutlinedControl } from './outlinedControl';

type Params = {
  readonly page: Page;
  readonly step: DemoStep;
};

type SpotParams = {
  readonly step: DemoStep;
  readonly control: OutlinedControl | null;
};

type SamePlaceParams = {
  readonly before: OutlinedControl | null;
  readonly after: OutlinedControl | null;
};

const HINT_LIMIT_MS = 15_000;
const STILL_LIMIT_MS = 6_000;
const SAMPLE_MS = 100;
const STILL_SAMPLES = 3;

const problemOf = ({ step, control }: SpotParams): string => {
  if (control === null) {
    return 'nothing is outlined';
  }
  if (control.isCovered) {
    return 'something covers the outlined control';
  }
  if (step.word !== null && !control.name.includes(step.word)) {
    return `the words say "${step.word}" and the outline is on "${control.name}"`;
  }
  if (!control.isEnabled) {
    return `"${control.name}" is outlined and cannot be pressed`;
  }
  return 'ready';
};

const isSamePlace = ({ before, after }: SamePlaceParams): boolean =>
  before?.x === after?.x && before?.y === after?.y && before?.name === after?.name;

export const stepControl = async ({ page, step }: Params): Promise<OutlinedControl> => {
  await expect(
    page.getByText(stepLabelOf({ step }), { exact: true }),
    `step ${step.id}: the guide does not reach it`,
  ).toBeVisible({ timeout: HINT_LIMIT_MS });
  await expect(
    page.getByText(step.instruction, { exact: true }),
    `step ${step.id}: the guide does not say what to press`,
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Show control' }),
    `step ${step.id}: its control is off the screen`,
  ).toHaveCount(0);

  let control: OutlinedControl | null = null;
  let stillSamples = 0;
  await expect
    .poll(
      async () => {
        const seen = await outlinedControl({ page });
        stillSamples = isSamePlace({ before: control, after: seen }) ? stillSamples + 1 : 0;
        control = seen;
        const problem = problemOf({ step, control });
        if (problem !== 'ready') {
          return problem;
        }
        return stillSamples < STILL_SAMPLES ? 'the outlined control keeps moving' : 'ready';
      },
      {
        message: `step ${step.id}: its control`,
        timeout: STILL_LIMIT_MS,
        intervals: [SAMPLE_MS],
      },
    )
    .toBe('ready');
  if (control === null) {
    throw new Error(`step ${step.id}: its control went away`);
  }
  return control;
};
