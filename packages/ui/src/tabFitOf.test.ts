import { describe, expect, it } from 'vitest';
import {
  FIT_GAP_PX,
  FIT_MORE_PX,
  FIT_PIN_PX,
  FIT_SHOWN_MIN_PX,
  FIT_TAB_MIN_PX,
  tabFitOf,
} from './tabFitOf';

const RESERVED = 36;
const BASE = { pinCount: 0, tabCount: 6, hasShownTab: true, reservedPx: RESERVED } as const;
const ALL_FIT = FIT_SHOWN_MIN_PX + 5 * FIT_TAB_MIN_PX + 6 * FIT_GAP_PX + RESERVED;

describe('tabFitOf', () => {
  it('shows every tab when nothing was measured', () => {
    expect(tabFitOf({ ...BASE, widthPx: null })).toEqual({ visibleCount: 6, overflowCount: 0 });
  });

  it('shows every tab while they fit, with no count', () => {
    expect(tabFitOf({ ...BASE, widthPx: ALL_FIT })).toEqual({ visibleCount: 6, overflowCount: 0 });
    expect(tabFitOf({ ...BASE, widthPx: ALL_FIT + 500 })).toEqual({
      visibleCount: 6,
      overflowCount: 0,
    });
  });

  it('moves tabs to the count, and the count button takes room', () => {
    const fit = tabFitOf({ ...BASE, widthPx: ALL_FIT - 1 });
    const usedPx =
      FIT_SHOWN_MIN_PX +
      (fit.visibleCount - 1) * FIT_TAB_MIN_PX +
      fit.visibleCount * FIT_GAP_PX +
      RESERVED +
      FIT_MORE_PX;

    expect(fit.visibleCount + fit.overflowCount).toBe(6);
    expect(fit.overflowCount).toBeGreaterThan(0);
    expect(usedPx).toBeLessThanOrEqual(ALL_FIT - 1);
  });

  it('keeps the shown tab even when nothing else fits', () => {
    expect(tabFitOf({ ...BASE, widthPx: 1 })).toEqual({ visibleCount: 1, overflowCount: 5 });
  });

  it('may show none when no tab is shown and nothing fits', () => {
    expect(tabFitOf({ ...BASE, hasShownTab: false, widthPx: 1 })).toEqual({
      visibleCount: 0,
      overflowCount: 6,
    });
  });

  it('counts pins as fixed squares that never leave', () => {
    const withPins = { ...BASE, pinCount: 2 };
    const pinsPx = 2 * (FIT_PIN_PX + FIT_GAP_PX);

    expect(tabFitOf({ ...withPins, widthPx: ALL_FIT + pinsPx })).toEqual({
      visibleCount: 6,
      overflowCount: 0,
    });
    expect(tabFitOf({ ...withPins, widthPx: ALL_FIT + pinsPx - 1 }).overflowCount).toBeGreaterThan(
      0,
    );
  });

  it('shows fewer tabs when the room shrinks, so the count grows', () => {
    const wide = tabFitOf({ ...BASE, widthPx: 520 });
    const narrow = tabFitOf({ ...BASE, widthPx: 400 });

    expect(narrow.overflowCount).toBeGreaterThan(wide.overflowCount);
  });
});
