import { describe, expect, it } from 'vitest';
import { pinFitOf } from './pinFitOf';
import { FIT_GAP_PX, FIT_MORE_PX, FIT_PIN_PX, FIT_SHOWN_MIN_PX } from './tabFitOf';

const PIN_PX = FIT_PIN_PX + FIT_GAP_PX;
const BASE = { pinCount: 10, hasShownTab: true, reservedPx: 36 } as const;
const FLOOR_PX = 36 + FIT_SHOWN_MIN_PX + FIT_GAP_PX;

describe('pinFitOf', () => {
  it('keeps every pin when nothing was measured', () => {
    expect(pinFitOf({ ...BASE, widthPx: null })).toBe(10);
  });

  it('keeps every pin while they fit beside the shown tab', () => {
    expect(pinFitOf({ ...BASE, widthPx: FLOOR_PX + 10 * PIN_PX })).toBe(10);
  });

  it('sends the pins that do not fit to the count and leaves room for it', () => {
    const widthPx = FLOOR_PX + 4 * PIN_PX + FIT_MORE_PX;

    expect(pinFitOf({ ...BASE, widthPx })).toBe(4);
  });

  it('shows no pin when not even one fits', () => {
    expect(pinFitOf({ ...BASE, widthPx: 1 })).toBe(0);
  });
});
