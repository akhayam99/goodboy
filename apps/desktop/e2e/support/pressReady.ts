import { expect, type Locator, type Page } from '@playwright/test';

type Params = {
  readonly control: Locator;
};

type Place = Readonly<{
  x: number;
  y: number;
}>;

type WheelParams = {
  readonly page: Page;
  readonly place: Place;
};

const EDGE_PX = 80;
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

const wheelTo = async ({ page, place }: WheelParams): Promise<boolean> => {
  const { innerHeight: height, innerWidth: width } = await page.evaluate(() => ({
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
  if (place.y >= 0 && place.y <= height) {
    return true;
  }
  const middle = height / 2;
  await page.mouse.move(Math.min(Math.max(place.x, EDGE_PX), width - EDGE_PX), middle);
  await page.mouse.wheel(0, place.y - middle);
  return false;
};

export const pressReady = async ({ control }: Params): Promise<void> => {
  let place: Place = { x: -1, y: -1 };
  let stillSamples = 0;
  await expect
    .poll(
      async () => {
        const seen = await paintedPlaceOf({ control });
        const isInView = await wheelTo({ page: control.page(), place: seen });
        const isEnabled = await control.isEnabled();
        const isStill = isEnabled && isInView && seen.x === place.x && seen.y === place.y;
        stillSamples = isStill ? stillSamples + 1 : 0;
        place = seen;
        return stillSamples;
      },
      { message: 'the control is enabled and keeps its place', intervals: [SAMPLE_MS] },
    )
    .toBeGreaterThanOrEqual(STILL_SAMPLES);
  await control.page().mouse.click(place.x, place.y);
};
