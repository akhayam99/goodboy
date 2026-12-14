import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderAvailability } from '@goodboy/core/providers';
import type { AppStore } from '../../store';
import { startAvailabilityChecks } from './startAvailabilityChecks';

const MINUTE = 60_000;

type Checked = Pick<AppStore, 'providerAvailability' | 'checkProviderAvailability'>;

let availability: Checked['providerAvailability'];
let checks: number;
let isFailing: boolean;
let listeners: Array<() => void>;

const entry = (partial: Partial<ProviderAvailability>): ProviderAvailability => ({
  state: 'available',
  checkedAt: Date.now(),
  nextCheckAt: Date.now() + 15 * MINUTE,
  failure: null,
  ...partial,
});

const getState = (): Checked => ({
  providerAvailability: availability,
  checkProviderAvailability: async () => {
    checks += 1;
    availability = Object.fromEntries(
      Object.entries(availability).map(([id, value]) => [
        id,
        value.nextCheckAt !== null && value.nextCheckAt <= Date.now()
          ? { ...value, nextCheckAt: Date.now() + 15 * MINUTE }
          : value,
      ]),
    );
    if (isFailing) {
      throw new Error('check failed');
    }
  },
});

const subscribe = (listener: () => void) => {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((other) => other !== listener);
  };
};

const start = () => startAvailabilityChecks({ getState, subscribe, nowMs: Date.now });

const change = (next: Checked['providerAvailability']) => {
  availability = next;
  for (const listener of listeners) {
    listener();
  }
};

beforeEach(() => {
  vi.useFakeTimers();
  availability = { cursor: entry({}) };
  checks = 0;
  isFailing = false;
  listeners = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startAvailabilityChecks', () => {
  it('checks soon after boot, then every 15 minutes while every provider is available', async () => {
    const stop = start();

    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(15 * MINUTE - 2_001);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);
    stop();
  });

  it('probes once at the reset time of a provider out of quota, plus the margin', async () => {
    const stop = start();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);

    change({
      cursor: entry({ state: 'quota', nextCheckAt: Date.now() + 40 * MINUTE + 30_000 }),
    });
    await vi.advanceTimersByTimeAsync(40 * MINUTE + 29_999);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);
    stop();
  });

  it('re-arms an earlier timer when a failure mark brings a check due sooner', async () => {
    const stop = start();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);

    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    change({ cursor: entry({ state: 'down', nextCheckAt: Date.now() + 30_000 }) });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);
    stop();
  });

  it('runs no timer for a provider that is signed out', async () => {
    availability = { cursor: entry({ state: 'signed-out', nextCheckAt: null }) };
    const stop = start();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);

    await vi.advanceTimersByTimeAsync(14 * MINUTE);

    expect(checks).toBe(1);
    stop();
  });

  it('never asks a down provider faster than the healthy cadence', async () => {
    availability = { cursor: entry({ state: 'down' }) };
    const stop = start();
    await vi.advanceTimersByTimeAsync(2_000);

    await vi.advanceTimersByTimeAsync(15 * MINUTE - 2_001);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);
    stop();
  });

  it('keeps the healthy cadence after a check that throws', async () => {
    isFailing = true;
    const stop = start();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBe(1);

    await vi.advanceTimersByTimeAsync(15 * MINUTE - 1);
    expect(checks).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checks).toBe(2);
    stop();
  });

  it('stops the timer', async () => {
    const stop = start();
    stop();

    await vi.advanceTimersByTimeAsync(30 * MINUTE);

    expect(checks).toBe(0);
  });
});
