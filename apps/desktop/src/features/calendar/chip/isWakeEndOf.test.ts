import { describe, expect, it } from 'vitest';
import { isWakeEndOf } from './isWakeEndOf';

const MINUTE = 60_000;

describe('isWakeEndOf', () => {
  it('ends only when both reads say gone and the sleep outlasted the grace', () => {
    expect(isWakeEndOf({ isFirstGone: true, isSecondGone: true, gapMs: 3 * MINUTE })).toBe(true);
  });

  it('changes nothing when one read flickers', () => {
    expect(isWakeEndOf({ isFirstGone: true, isSecondGone: false, gapMs: 3 * MINUTE })).toBe(false);
    expect(isWakeEndOf({ isFirstGone: false, isSecondGone: true, gapMs: 3 * MINUTE })).toBe(false);
  });

  it('leaves a sleep shorter than the grace to the held end', () => {
    expect(isWakeEndOf({ isFirstGone: true, isSecondGone: true, gapMs: 2 * MINUTE })).toBe(false);
  });
});
