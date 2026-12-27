import { expect, type Locator } from '@playwright/test';

type Params = {
  readonly control: Locator;
};

type Place = Readonly<{
  x: number;
  y: number;
}>;

const SAMPLE_MS = 100;
const STILL_SAMPLES = 5;

const paintedPlaceOf = async ({ control }: Params): Promise<Place> =>
  control.evaluate(
    (element) =>
      new Promise<Place>((resolve) => {
        requestAnimationFrame(() =>
          setTimeout(() => {
            const box = element.getBoundingClientRect();
            resolve({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
          }, 0),
        );
      }),
  );

export const pressReady = async ({ control }: Params): Promise<void> => {
  let place: Place = { x: -1, y: -1 };
  let stillSamples = 0;
  await expect
    .poll(
      async () => {
        await control.scrollIntoViewIfNeeded();
        const seen = await paintedPlaceOf({ control });
        stillSamples = seen.x === place.x && seen.y === place.y ? stillSamples + 1 : 0;
        place = seen;
        return stillSamples;
      },
      { message: 'the control keeps its place', intervals: [SAMPLE_MS] },
    )
    .toBeGreaterThanOrEqual(STILL_SAMPLES);
  await control.page().mouse.click(place.x, place.y);
};
