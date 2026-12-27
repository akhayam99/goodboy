import { expect, type Page } from '@playwright/test';
import { demoSteps } from '../support/demoSteps';
import { openDemo } from '../support/openDemo';
import { placesOf } from '../support/placesOf';
import { pressControl } from '../support/pressControl';
import { stepControl } from '../support/stepControl';
import { test } from '../support/test';
import { walkDemo } from '../support/walkDemo';

const LANDING_FRAMES = 2;
const WATCHED_MS = 2_000;
const SAME_PLACE_PX = 4;

type Params = {
  readonly page: Page;
  readonly after: string;
  readonly button: string;
};

const expectStill = async ({ page, after, button }: Params): Promise<void> => {
  const steps = demoSteps();
  const index = steps.findIndex(({ id }) => id === after);
  const step = steps[index];
  if (step === undefined) {
    throw new Error(`the demo has no step ${after}`);
  }
  await openDemo({ page });
  await walkDemo({ page, steps: steps.slice(0, index) });
  const control = await stepControl({ page, step });
  const watched = placesOf({ page, name: button, forMs: WATCHED_MS });
  await pressControl({ page, step, control, pressWith: 'mouse' });
  const places = (await watched).slice(LANDING_FRAMES);
  const moved = Math.max(...places) - Math.min(...places);
  expect(moved, `"${button}" moved after it landed: ${places.join(' ')}`).toBeLessThanOrEqual(
    SAME_PLACE_PX,
  );
};

for (const size of [
  { width: 1024, height: 640 },
  { width: 1440, height: 900 },
]) {
  test.describe(`a card in the chat keeps its place at ${size.width} by ${size.height}`, () => {
    test.use({ viewport: size });

    test('a question', async ({ page }) => {
      await expectStill({ page, after: 'start', button: 'Return the original credit' });
    });

    test('a plan', async ({ page }) => {
      await expectStill({ page, after: 'answer', button: 'Approve and build' });
    });

    test('a plan that comes back changed', async ({ page }) => {
      await expectStill({ page, after: 'change-plan', button: 'Approve and build' });
    });
  });
}
