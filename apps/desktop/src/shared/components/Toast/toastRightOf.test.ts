import { describe, expect, it } from 'vitest';
import { TOAST_GUTTER_PX, TOAST_WIDTH_PX, toastRightOf } from './toastRightOf';

const VIEWPORT = 1440;
const STACK = { top: 700, bottom: 884 };

describe('toastRightOf', () => {
  it('sits in the corner of the window, 16px from the right, with nothing under it', () => {
    expect(toastRightOf({ viewportWidth: VIEWPORT, stack: STACK, views: [] })).toBe(16);
    expect(TOAST_GUTTER_PX).toBe(16);
  });

  it('is not moved by a panel, because a panel is not a native view', () => {
    expect(toastRightOf({ viewportWidth: VIEWPORT, stack: STACK, views: [] })).toBe(
      TOAST_GUTTER_PX,
    );
  });

  it('keeps left of a native view that is under the corner', () => {
    const view = { left: 900, right: VIEWPORT, top: 100, bottom: 900 };
    expect(toastRightOf({ viewportWidth: VIEWPORT, stack: STACK, views: [view] })).toBe(556);
  });

  it('ignores a native view that is above the stack', () => {
    const view = { left: 900, right: VIEWPORT, top: 100, bottom: 600 };
    expect(toastRightOf({ viewportWidth: VIEWPORT, stack: STACK, views: [view] })).toBe(16);
  });

  it('ignores a native view that ends left of the toast column', () => {
    const view = { left: 100, right: VIEWPORT - TOAST_WIDTH_PX - 20, top: 100, bottom: 900 };
    expect(toastRightOf({ viewportWidth: VIEWPORT, stack: STACK, views: [view] })).toBe(16);
  });
});
