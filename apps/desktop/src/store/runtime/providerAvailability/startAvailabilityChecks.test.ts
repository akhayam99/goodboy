import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderAvailabilityState } from '@goodboy/core/providers';
import type { AppStore } from '../../store';
import { startAvailabilityChecks } from './startAvailabilityChecks';

type Script = {
  state: ProviderAvailabilityState;
  streak: number;
  isFailing: boolean;
};

const MINUTE = 60_000;

let script: Script;
let checks: number;

const getState = (): Pick<AppStore, 'providerAvailability' | 'checkProviderAvailability'> => ({
  providerAvailability: {
    cursor: {
      state: script.state,
      checkedAt: Date.now(),
      downStreak: script.streak,
      failure: null,
    },
  },
  checkProviderAvailability: async () => {
    checks += 1;
    if (script.isFailing) {
      throw new Error('check failed');
    }
  },
});

beforeEach(() => {
  vi.useFakeTimers();
  script = { state: 'available', streak: 0, isFailing: false };
  checks = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startAvailabilityChecks', () => {
  it('checks soon after boot, then every 5 minutes while every provider is available', async () => {
    const stop = startAvailabilityChecks({ getState, nowMs: Date.now });

    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(5 * MINUTE - 1);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);
    stop();
  });

  it('asks a provider that is down again after 30 seconds, then backs off', async () => {
    script = { state: 'signed-out', streak: 1, isFailing: false };
    const stop = startAvailabilityChecks({ getState, nowMs: Date.now });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);

    await vi.advanceTimersByTimeAsync(29_999);
    expect(checks).toBe(1);
    script.streak = 2;
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(checks).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(3);
    stop();
  });

  it('never waits longer than 5 minutes for a provider that stays down', async () => {
    script = { state: 'down', streak: 9, isFailing: false };
    const stop = startAvailabilityChecks({ getState, nowMs: Date.now });
    await vi.advanceTimersByTimeAsync(2_000);

    await vi.advanceTimersByTimeAsync(5 * MINUTE);

    expect(checks).toBe(2);
    stop();
  });

  it('goes back to the slow rhythm once the provider recovers', async () => {
    script = { state: 'rate-limited', streak: 1, isFailing: false };
    const stop = startAvailabilityChecks({ getState, nowMs: Date.now });
    await vi.advanceTimersByTimeAsync(2_000);
    script = { state: 'available', streak: 0, isFailing: false };
    await vi.advanceTimersByTimeAsync(30_000);
    expect(checks).toBe(2);

    await vi.advanceTimersByTimeAsync(5 * MINUTE - 1);
    expect(checks).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(3);
    stop();
  });

  it('backs off and keeps going after a check that throws', async () => {
    script.isFailing = true;
    const stop = startAvailabilityChecks({ getState, nowMs: Date.now });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(checks).toBe(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(checks).toBe(3);
    stop();
  });

  it('stops the timer', async () => {
    const stop = startAvailabilityChecks({ getState, nowMs: Date.now });
    stop();

    await vi.advanceTimersByTimeAsync(10 * MINUTE);

    expect(checks).toBe(0);
  });
});
