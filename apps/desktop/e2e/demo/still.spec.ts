import { expect, type Page } from '@playwright/test';
import { arriveAround } from '../support/arriveAround';
import { demoSteps } from '../support/demoSteps';
import { openDemo } from '../support/openDemo';
import { placesOf } from '../support/placesOf';
import { pressControl } from '../support/pressControl';
import { stepControl } from '../support/stepControl';
import { test } from '../support/test';
import { walkDemo } from '../support/walkDemo';

const LANDING_FRAMES = 2;
const LANDING_MS = 250;
const WATCHED_MS = 2_000;
const SAME_PLACE_PX = 4;
const LATE_HEIGHTS_PX = [28, 76, 252];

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
  const places = await watched;
  const tops = places
    .slice(LANDING_FRAMES)
    .filter(({ afterMs }) => afterMs > LANDING_MS)
    .map(({ top }) => top);
  const seen = places.map(({ top, afterMs }) => `${top} at ${afterMs}`).join(', ');
  expect(tops.length, seen).toBeGreaterThan(0);
  expect(
    Math.max(...tops) - Math.min(...tops),
    `"${button}" moved after it landed: ${seen}`,
  ).toBeLessThanOrEqual(SAME_PLACE_PX);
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

    test('a plan while lines and cards come and go around it', async ({ page }) => {
      await expectStill({ page, after: 'answer', button: 'Approve and build' });
      for (const heightPx of LATE_HEIGHTS_PX) {
        for (const side of ['below', 'above'] as const) {
          const tops = await arriveAround({ page, name: 'Approve and build', side, heightPx });
          expect(
            Math.max(...tops) - Math.min(...tops),
            `${heightPx} px ${side}: ${tops.join(', ')}`,
          ).toBeLessThanOrEqual(SAME_PLACE_PX);
        }
      }
    });
  });
}
