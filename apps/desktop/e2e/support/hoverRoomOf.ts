import type { Locator } from '@playwright/test';

type Params = {
  readonly control: Locator;
};

export type HoverRoom = {
  readonly left: number;
  readonly right: number;
  readonly contentRight: number;
  readonly isPainted: boolean;
  readonly isCut: boolean;
};

export const hoverRoomOf = async ({ control }: Params): Promise<HoverRoom> => {
  await control.scrollIntoViewIfNeeded();
  await control.hover();
  return control.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const own = getComputedStyle(element);
    const layer = getComputedStyle(element, '::before');
    const isLayered = layer.content !== 'none' && layer.position === 'absolute';
    const shape = {
      left: box.left + (isLayered ? Number.parseFloat(layer.left) : 0),
      right: box.right - (isLayered ? Number.parseFloat(layer.right) : 0),
    };
    const range = document.createRange();
    range.selectNodeContents(element);
    const content = range.getBoundingClientRect();
    let isCut = false;
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      if (getComputedStyle(node).overflowX !== 'visible') {
        const frame = node.getBoundingClientRect();
        isCut ||= shape.left < frame.left - 0.5 || shape.right > frame.right + 0.5;
      }
    }
    return {
      left: content.left - shape.left,
      right: shape.right - content.right,
      contentRight: content.right,
      isPainted: (isLayered ? layer : own).backgroundImage !== 'none',
      isCut,
    };
  });
};
