import type { Locator } from '@playwright/test';

type Params = {
  readonly inside: Locator;
  readonly selector: string;
};

export const boxCollisions = async ({ inside, selector }: Params): Promise<ReadonlyArray<string>> =>
  inside.evaluate((root, wanted) => {
    const slack = 1;
    const room = root.getBoundingClientRect();
    const boxes = [...root.querySelectorAll(wanted)]
      .map((element) => ({
        name: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim(),
        box: element.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0 && box.height > 0);
    const outside = boxes
      .filter(({ box }) => box.right > room.right + slack || box.left < room.left - slack)
      .map(({ name, box }) => `${name} ends at ${box.right}, the room ends at ${room.right}`);
    const over = boxes.flatMap((first, index) =>
      boxes
        .slice(index + 1)
        .filter(
          (second) =>
            first.box.left < second.box.right - slack &&
            second.box.left < first.box.right - slack &&
            first.box.top < second.box.bottom - slack &&
            second.box.top < first.box.bottom - slack,
        )
        .map((second) => `${first.name} lies over ${second.name}`),
    );
    return [...outside, ...over];
  }, selector);
