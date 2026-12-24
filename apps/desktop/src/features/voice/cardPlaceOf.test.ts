import { describe, expect, it } from 'vitest';
import { cardPlaceOf } from './cardPlaceOf';

const VIEWPORT = { width: 1440, height: 900 } as const;

describe('where the card sits', () => {
  it('sits 16 from the bottom right of the window with the dock closed', () => {
    expect(
      cardPlaceOf({ stage: null, dockLeft: null, viewport: VIEWPORT, isMaximized: false }),
    ).toEqual({ right: 16, bottom: 16 });
  });

  it('sits 16 from the bottom right of the page column', () => {
    expect(
      cardPlaceOf({
        stage: { left: 240, right: 1400, bottom: 880 },
        dockLeft: null,
        viewport: VIEWPORT,
        isMaximized: false,
      }),
    ).toEqual({ right: 56, bottom: 36 });
  });

  it('sits left of the dock so it never covers it', () => {
    const place = cardPlaceOf({
      stage: { left: 240, right: 1440, bottom: 900 },
      dockLeft: 1000,
      viewport: VIEWPORT,
      isMaximized: false,
    });

    expect(place).toEqual({ right: 456, bottom: 16 });
    expect(VIEWPORT.width - (place?.right ?? 0)).toBeLessThanOrEqual(1000);
  });

  it('draws no card when the page column is under 420', () => {
    expect(
      cardPlaceOf({
        stage: { left: 240, right: 640, bottom: 900 },
        dockLeft: null,
        viewport: VIEWPORT,
        isMaximized: false,
      }),
    ).toBeNull();
    expect(
      cardPlaceOf({
        stage: { left: 240, right: 1440, bottom: 900 },
        dockLeft: 600,
        viewport: VIEWPORT,
        isMaximized: false,
      }),
    ).toBeNull();
  });

  it('draws no card when a dock tool is at full width', () => {
    expect(
      cardPlaceOf({ stage: null, dockLeft: null, viewport: VIEWPORT, isMaximized: true }),
    ).toBeNull();
  });
});
