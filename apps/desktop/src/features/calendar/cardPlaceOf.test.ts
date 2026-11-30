import { describe, expect, it } from 'vitest';
import { CAL_CARD_PX } from '@goodboy/ui';
import { CARD_INSET_PX, cardPlaceOf, type CardBox, type CardSize } from './cardPlaceOf';

const BOUNDS: CardSize = { width: 900, height: 600 };

type AnchorParams = {
  readonly left: number;
  readonly top: number;
};

const anchorAt = ({ left, top }: AnchorParams): CardBox => ({
  left,
  top,
  width: 120,
  height: 52,
});

describe('cardPlaceOf', () => {
  it('opens to the right of the block when there is room', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 100, top: 200 }),
      bounds: BOUNDS,
      cardHeight: 300,
    });

    expect(place.left).toBe(228);
    expect(place.top).toBe(200);
    expect(place.width).toBe(CAL_CARD_PX);
    expect(place.isPinned).toBe(false);
  });

  it('flips to the left near the right edge', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 700, top: 200 }),
      bounds: BOUNDS,
      cardHeight: 300,
    });

    expect(place.left).toBe(700 - 8 - CAL_CARD_PX);
  });

  it('never leaves the page bounds, whatever the anchor', () => {
    const outside: Array<string> = [];
    for (let left = 0; left <= 800; left += 40) {
      for (let top = 0; top <= 560; top += 40) {
        const place = cardPlaceOf({
          anchor: anchorAt({ left, top }),
          bounds: BOUNDS,
          cardHeight: 420,
        });
        const isInside =
          place.left >= CARD_INSET_PX &&
          place.left + place.width <= BOUNDS.width - CARD_INSET_PX &&
          place.top >= CARD_INSET_PX &&
          place.top + Math.min(420, place.maxHeight) <= BOUNDS.height - CARD_INSET_PX;
        if (!isInside) {
          outside.push(`${left},${top}`);
        }
      }
    }

    expect(outside).toEqual([]);
  });

  it('goes below or above the block when neither side has room', () => {
    const bounds: CardSize = { width: 600, height: 700 };
    const wide = { left: 20, top: 100, width: 560, height: 40 };
    const below = cardPlaceOf({ anchor: wide, bounds, cardHeight: 300 });
    const above = cardPlaceOf({ anchor: { ...wide, top: 520 }, bounds, cardHeight: 300 });

    expect(below.top).toBe(148);
    expect(above.top).toBe(520 - 8 - 300);
  });

  it('shrinks to the page minus its insets when the page is narrow', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 10, top: 10 }),
      bounds: { width: 560, height: 500 },
      cardHeight: 200,
    });

    expect(place.width).toBe(CAL_CARD_PX);
    expect(
      cardPlaceOf({
        anchor: anchorAt({ left: 10, top: 10 }),
        bounds: { width: 380, height: 500 },
        cardHeight: 200,
      }).width,
    ).toBe(356);
  });

  it('pins to the bottom of the page under 520px, page wide', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 10, top: 10 }),
      bounds: { width: 480, height: 500 },
      cardHeight: 200,
    });

    expect(place).toMatchObject({ left: 12, top: 288, width: 456, isPinned: true });
  });

  it('caps the card at the page height minus its insets', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 10, top: 10 }),
      bounds: { width: 900, height: 300 },
      cardHeight: 900,
    });

    expect(place.maxHeight).toBe(276);
    expect(place.top).toBe(CARD_INSET_PX);
  });
});
