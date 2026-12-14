import { describe, expect, it } from 'vitest';
import {
  AVAILABLE_CHECK_MS,
  FIRST_RECHECK_MS,
  MAX_RECHECK_MS,
  nextAvailabilityCheckMs,
} from './nextAvailabilityCheckMs';

describe('nextAvailabilityCheckMs', () => {
  it('checks an available provider every few minutes', () => {
    expect(nextAvailabilityCheckMs({ state: 'available', downStreak: 0 })).toBe(AVAILABLE_CHECK_MS);
    expect(nextAvailabilityCheckMs({ state: 'unknown', downStreak: 0 })).toBe(AVAILABLE_CHECK_MS);
  });

  it('backs off while a provider is down, doubling up to a cap', () => {
    const delays = [1, 2, 3, 4, 5, 6, 9].map((downStreak) =>
      nextAvailabilityCheckMs({ state: 'down', downStreak }),
    );
    expect(delays).toEqual([
      FIRST_RECHECK_MS,
      FIRST_RECHECK_MS * 2,
      FIRST_RECHECK_MS * 4,
      FIRST_RECHECK_MS * 8,
      MAX_RECHECK_MS,
      MAX_RECHECK_MS,
      MAX_RECHECK_MS,
    ]);
  });

  it('re-checks every unavailable state faster than an available one', () => {
    for (const state of ['signed-out', 'quota', 'rate-limited', 'down'] as const) {
      expect(nextAvailabilityCheckMs({ state, downStreak: 1 })).toBeLessThan(AVAILABLE_CHECK_MS);
    }
  });
});
