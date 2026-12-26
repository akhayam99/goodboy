// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { nativeViewRects } from '../nativeViewRects';
import { placeFloating, type FloatingRect, type FloatingSide } from '../placeFloating';

const VIEWPORT = { width: 1000, height: 600 };
const GAP = 4;
const EDGE = 8;

type RectParams = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

type PlaceParams = {
  readonly anchor: FloatingRect;
  readonly side: FloatingSide;
  readonly width?: number;
  readonly alignment?: 'start' | 'center' | 'end';
};

type ViewParams = {
  readonly cover: string | null;
};

const rectAt = ({ left, top, width, height }: RectParams): FloatingRect => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

const PAGE = rectAt({ left: 500, top: 100, width: 490, height: 490 });

const place = ({ anchor, side, width = 320, alignment = 'start' }: PlaceParams) =>
  placeFloating({
    anchor,
    tip: { width, height: 160 },
    side,
    gap: GAP,
    edge: EDGE,
    alignment,
    viewport: VIEWPORT,
    views: [PAGE],
  });

const addView = ({ cover }: ViewParams): void => {
  const view = document.createElement('div');
  view.setAttribute('data-browser-view', 'row-1');
  Object.defineProperty(view, 'getBoundingClientRect', {
    value: () => new DOMRect(PAGE.left, PAGE.top, PAGE.width, PAGE.height),
  });
  if (cover !== null) {
    const card = document.createElement('div');
    card.setAttribute('data-browser-cover', cover);
    view.append(card);
  }
  document.body.append(view);
};

afterEach(() => {
  document.body.replaceChildren();
});

describe('placeFloating beside a native page', () => {
  it('moves a question under a row left until it clears the page', () => {
    const coords = place({
      anchor: rectAt({ left: 300, top: 200, width: 180, height: 28 }),
      side: 'bottom',
    });

    expect(coords.left + 320).toBe(PAGE.left - GAP);
    expect(coords.top).toBe(232);
  });

  it('opens a right click menu on the left of the pointer when the page is on its right', () => {
    const coords = place({
      anchor: rectAt({ left: 400, top: 200, width: 0, height: 0 }),
      side: 'right',
    });

    expect(coords.side).toBe('left');
    expect(coords.left + 320).toBeLessThanOrEqual(400);
  });

  it('slides a right click menu clear of the page when neither side of the pointer has room', () => {
    const coords = place({
      anchor: rectAt({ left: 250, top: 200, width: 0, height: 0 }),
      side: 'right',
    });

    expect(coords.left + 320).toBe(PAGE.left - GAP);
  });

  it('opens a tooltip of the address row above it, not on the page', () => {
    const coords = placeFloating({
      anchor: rectAt({ left: 700, top: 64, width: 28, height: 28 }),
      tip: { width: 80, height: 28 },
      side: 'bottom',
      gap: GAP,
      edge: EDGE,
      viewport: VIEWPORT,
      views: [PAGE],
    });
    expect(coords.side).toBe('top');
    expect(coords.top + 28).toBeLessThanOrEqual(64);
  });

  it('stays under its trigger when no place is free, so the page hides for it', () => {
    const anchor = rectAt({ left: 900, top: 64, width: 28, height: 28 });

    expect(place({ anchor, side: 'bottom', alignment: 'end' })).toEqual(
      placeFloating({
        anchor,
        tip: { width: 320, height: 160 },
        side: 'bottom',
        gap: GAP,
        edge: EDGE,
        alignment: 'end',
        viewport: VIEWPORT,
        views: [],
      }),
    );
  });

  it('changes nothing for a surface that never reaches the page', () => {
    const anchor = rectAt({ left: 20, top: 200, width: 100, height: 28 });

    expect(place({ anchor, side: 'bottom' }).left).toBe(20);
  });
});

describe('nativeViewRects', () => {
  it('reads the page, also while a menu hides it', () => {
    addView({ cover: 'menu' });

    expect(nativeViewRects()).toEqual([expect.objectContaining({ left: 500, right: 990 })]);
  });

  it('leaves out a page that sits under another page or a dialog', () => {
    addView({ cover: 'page' });
    addView({ cover: 'dialog' });

    expect(nativeViewRects()).toEqual([]);
  });
});
