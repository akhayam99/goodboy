// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { visibleRectOf } from './visibleRectOf';

type BoxParams = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

type ElementParams = {
  readonly box: BoxParams;
  readonly overflow?: string;
};

const elementOf = ({ box, overflow }: ElementParams): HTMLElement => {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => new DOMRect(box.left, box.top, box.width, box.height);
  if (overflow !== undefined) {
    element.style.overflowX = overflow;
    element.style.overflowY = overflow;
  }
  return element;
};

beforeEach(() => {
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1200);
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('visibleRectOf', () => {
  it('returns the element rect when no ancestor clips it', () => {
    const parent = elementOf({ box: { left: 0, top: 0, width: 1200, height: 800 } });
    const page = elementOf({ box: { left: 20, top: 30, width: 900, height: 600 } });
    parent.append(page);
    document.body.append(parent);

    expect(visibleRectOf({ element: page })).toEqual({
      left: 20,
      top: 30,
      width: 900,
      height: 600,
    });
  });

  it('cuts the rect by a clipping ancestor shorter than the page', () => {
    const pane = elementOf({
      box: { left: 100, top: 50, width: 700, height: 300 },
      overflow: 'hidden',
    });
    const page = elementOf({ box: { left: 20, top: 30, width: 900, height: 600 } });
    pane.append(page);
    document.body.append(pane);

    expect(visibleRectOf({ element: page })).toEqual({
      left: 100,
      top: 50,
      width: 700,
      height: 300,
    });
  });

  it('cuts by every clipping ancestor, scroll panes included', () => {
    const outer = elementOf({
      box: { left: 0, top: 0, width: 600, height: 500 },
      overflow: 'clip',
    });
    const inner = elementOf({
      box: { left: 50, top: 40, width: 800, height: 700 },
      overflow: 'auto',
    });
    const page = elementOf({ box: { left: 0, top: 0, width: 1000, height: 1000 } });
    inner.append(page);
    outer.append(inner);
    document.body.append(outer);

    expect(visibleRectOf({ element: page })).toEqual({
      left: 50,
      top: 40,
      width: 550,
      height: 460,
    });
  });

  it('cuts the rect by the window', () => {
    const page = elementOf({ box: { left: 1000, top: 700, width: 600, height: 600 } });
    document.body.append(page);

    expect(visibleRectOf({ element: page })).toEqual({
      left: 1000,
      top: 700,
      width: 200,
      height: 100,
    });
  });

  it('clamps to zero size when an ancestor sits fully outside the rect', () => {
    const pane = elementOf({
      box: { left: 2000, top: 2000, width: 300, height: 300 },
      overflow: 'hidden',
    });
    const page = elementOf({ box: { left: 0, top: 0, width: 900, height: 600 } });
    pane.append(page);
    document.body.append(pane);

    const visible = visibleRectOf({ element: page });

    expect(visible.width).toBe(0);
    expect(visible.height).toBe(0);
  });
});
