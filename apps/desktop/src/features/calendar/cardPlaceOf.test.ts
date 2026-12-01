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

  it('slides a side card up so it ends inside the bottom of the visible area', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 100, top: 560 }),
      bounds: BOUNDS,
      cardHeight: 300,
    });

    expect(place.left).toBe(228);
    expect(place.top).toBe(BOUNDS.height - CARD_INSET_PX - 300);
  });

  it('opens above a bottom meeting when neither side has room', () => {
    const bounds: CardSize = { width: 600, height: 700 };
    const place = cardPlaceOf({
      anchor: { left: 20, top: 640, width: 560, height: 40 },
      bounds,
      cardHeight: 300,
    });

    expect(place.top).toBe(640 - 8 - 300);
    expect(place.top + 300).toBeLessThanOrEqual(bounds.height - CARD_INSET_PX);
  });

  it('keeps a card at the top of the visible area below its inset', () => {
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 100, top: 0 }),
      bounds: BOUNDS,
      cardHeight: 300,
    });

    expect(place.top).toBe(CARD_INSET_PX);
  });

  it('clamps a card taller than the space with a max height for its own scroll', () => {
    const bounds: CardSize = { width: 600, height: 500 };
    const place = cardPlaceOf({
      anchor: { left: 20, top: 440, width: 560, height: 40 },
      bounds,
      cardHeight: 900,
    });

    expect(place.maxHeight).toBe(476);
    expect(place.top).toBe(CARD_INSET_PX);
  });

  it('places inside a visible rectangle that starts below and right of the origin', () => {
    const origin = { left: 40, top: 80 };
    const bounds: CardSize = { width: 800, height: 400 };
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 140, top: 500 }),
      bounds,
      cardHeight: 300,
      origin,
    });

    expect(place.left).toBeGreaterThanOrEqual(origin.left + CARD_INSET_PX);
    expect(place.top).toBe(origin.top + bounds.height - CARD_INSET_PX - 300);
    expect(place.maxHeight).toBe(376);
  });

  it('pins inside a narrow visible rectangle that starts below and right of the origin', () => {
    const origin = { left: 40, top: 80 };
    const bounds: CardSize = { width: 400, height: 500 };
    const place = cardPlaceOf({
      anchor: anchorAt({ left: 100, top: 120 }),
      bounds,
      cardHeight: 200,
      origin,
    });

    expect(place.isPinned).toBe(true);
    expect(place.left).toBe(origin.left + CARD_INSET_PX);
    expect(place.width).toBe(bounds.width - 2 * CARD_INSET_PX);
    expect(place.top).toBe(origin.top + bounds.height - CARD_INSET_PX - 200);
  });

  it('never leaves an offset visible rectangle, whatever the anchor or width', () => {
    const origin = { left: 60, top: 90 };
    const outside: Array<string> = [];
    for (const width of [400, 480, 700]) {
      const bounds: CardSize = { width, height: 420 };
      for (let left = -100; left <= 900; left += 50) {
        for (let top = -100; top <= 700; top += 50) {
          const place = cardPlaceOf({
            anchor: anchorAt({ left, top }),
            bounds,
            cardHeight: 380,
            origin,
          });
          const isInside =
            place.left >= origin.left + CARD_INSET_PX &&
            place.left + place.width <= origin.left + bounds.width - CARD_INSET_PX &&
            place.top >= origin.top + CARD_INSET_PX &&
            place.top + Math.min(380, place.maxHeight) <=
              origin.top + bounds.height - CARD_INSET_PX;
          if (!isInside) {
            outside.push(`${width}:${left},${top}`);
          }
        }
      }
    }

    expect(outside).toEqual([]);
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
