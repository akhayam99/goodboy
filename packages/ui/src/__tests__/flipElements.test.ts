// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { flipElements } from '../flipElements';

type Spot = {
  readonly left: number;
  readonly top: number;
};

type RectParams = {
  readonly element: HTMLElement;
  readonly spots: ReadonlyArray<Spot>;
};

const stubRects = ({ element, spots }: RectParams): void => {
  const queue = [...spots];
  vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => {
    const spot = queue.shift() ?? { left: 0, top: 0 };
    return new DOMRect(spot.left, spot.top, 100, 20);
  });
};

const mount = (): { readonly root: HTMLElement; readonly part: HTMLElement } => {
  const root = document.createElement('div');
  const part = document.createElement('span');
  part.setAttribute('data-flip', '');
  root.append(part);
  document.body.append(root);
  Object.defineProperty(part, 'offsetParent', { value: root });
  return { root, part };
};

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('flipElements', () => {
  it('runs the change and glides each marked part from where it was to where it lands', () => {
    const { root, part } = mount();
    const animate = vi.fn();
    Object.assign(root, { animate });
    Object.assign(part, { animate });
    stubRects({ element: root, spots: [] });
    stubRects({
      element: part,
      spots: [
        { left: 0, top: 40 },
        { left: 24, top: 8 },
      ],
    });
    const change = vi.fn();

    const flips = flipElements({
      root,
      selector: '[data-flip]',
      change,
      duration: 200,
      easing: 'ease-out',
    });

    expect(change).toHaveBeenCalledTimes(1);
    expect(flips).toHaveLength(1);
    expect(animate).toHaveBeenCalledWith(
      [
        { transformOrigin: 'left top', transform: 'translate(-24px, 32px) scale(1)' },
        { transformOrigin: 'left top', transform: 'none' },
      ],
      { duration: 200, easing: 'ease-out' },
    );
  });

  it('still runs the change and animates nothing when the element cannot animate', () => {
    const { root } = mount();
    const change = vi.fn();

    const flips = flipElements({
      root,
      selector: '[data-flip]',
      change,
      duration: 200,
      easing: 'ease',
    });

    expect(change).toHaveBeenCalledTimes(1);
    expect(flips).toEqual([]);
  });
});
