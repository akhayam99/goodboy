import { describe, expect, it } from 'vitest';
import { isWakeEndOf } from './isWakeEndOf';

const MINUTE = 60_000;

const BASE = {
  isFirstGone: true,
  isSecondGone: true,
  gapMs: 3 * MINUTE,
  state: 'paused',
  pauseCause: 'left',
  tracked: { family: 'zoom', canEnd: true },
} as const;

describe('isWakeEndOf', () => {
  it('ends only when both reads say gone and the sleep outlasted the grace', () => {
    expect(isWakeEndOf(BASE)).toBe(true);
  });

  it('changes nothing when one read flickers', () => {
    expect(isWakeEndOf({ ...BASE, isSecondGone: false })).toBe(false);
    expect(isWakeEndOf({ ...BASE, isFirstGone: false })).toBe(false);
  });

  it('leaves a sleep shorter than the grace to the held end', () => {
    expect(isWakeEndOf({ ...BASE, gapMs: 2 * MINUTE })).toBe(false);
  });

  it('never ends a recording, which first gets its own pause and grace', () => {
    expect(isWakeEndOf({ ...BASE, state: 'recording', pauseCause: null })).toBe(false);
  });

  it('never ends a pause of mine', () => {
    expect(isWakeEndOf({ ...BASE, pauseCause: 'me' })).toBe(false);
  });

  it('never ends a pause only app', () => {
    expect(isWakeEndOf({ ...BASE, tracked: { family: 'slack', canEnd: false } })).toBe(false);
  });
});
