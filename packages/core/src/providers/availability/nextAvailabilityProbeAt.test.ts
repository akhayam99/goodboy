import { describe, expect, it } from 'vitest';
import {
  HEALTHY_CHECK_MS,
  RESET_MARGIN_MS,
  STALE_CHECK_MS,
  isAvailabilityStale,
  nextAvailabilityProbeAt,
} from './nextAvailabilityProbeAt';

const NOW = 1_000_000;

describe('nextAvailabilityProbeAt', () => {
  it('checks a healthy or unknown provider every 15 minutes', () => {
    expect(nextAvailabilityProbeAt({ state: 'available', resetAtMs: null, nowMs: NOW })).toBe(
      NOW + HEALTHY_CHECK_MS,
    );
    expect(nextAvailabilityProbeAt({ state: 'unknown', resetAtMs: null, nowMs: NOW })).toBe(
      NOW + HEALTHY_CHECK_MS,
    );
  });

  it('never checks a down provider faster than the healthy cadence', () => {
    expect(nextAvailabilityProbeAt({ state: 'down', resetAtMs: null, nowMs: NOW })).toBe(
      NOW + HEALTHY_CHECK_MS,
    );
  });

  it('schedules one probe at the reset time plus a margin for quota and rate limits', () => {
    const resetAtMs = NOW + 40 * 60_000;
    for (const state of ['quota', 'rate-limited'] as const) {
      expect(nextAvailabilityProbeAt({ state, resetAtMs, nowMs: NOW })).toBe(
        resetAtMs + RESET_MARGIN_MS,
      );
    }
  });

  it('falls back to the healthy cadence when no reset time is known or it has passed', () => {
    expect(nextAvailabilityProbeAt({ state: 'quota', resetAtMs: null, nowMs: NOW })).toBe(
      NOW + HEALTHY_CHECK_MS,
    );
    expect(nextAvailabilityProbeAt({ state: 'rate-limited', resetAtMs: NOW - 1, nowMs: NOW })).toBe(
      NOW + HEALTHY_CHECK_MS,
    );
  });

  it('sets no timer while signed out', () => {
    expect(
      nextAvailabilityProbeAt({ state: 'signed-out', resetAtMs: null, nowMs: NOW }),
    ).toBeNull();
  });
});

describe('isAvailabilityStale', () => {
  it('is stale past 5 minutes or when never checked', () => {
    expect(isAvailabilityStale({ checkedAt: null, nowMs: NOW })).toBe(true);
    expect(isAvailabilityStale({ checkedAt: NOW - STALE_CHECK_MS, nowMs: NOW })).toBe(false);
    expect(isAvailabilityStale({ checkedAt: NOW - STALE_CHECK_MS - 1, nowMs: NOW })).toBe(true);
  });
});
