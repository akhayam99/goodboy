// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type ProviderLimits,
  type ProviderLimitWindow,
} from '@goodboy/types';
import { limitResetAtOf } from './limitResetAtOf';

const NOW_MS = new Date(2026, 6, 30, 9, 0, 0).getTime();
const SAID_AT = new Date(2026, 6, 30, 15, 45, 0, 0).getTime();
const HOUR_MS = 60 * 60_000;

type WindowParams = Partial<Omit<ProviderLimitWindow, 'resetsAt'>> & {
  readonly inHours: number;
};

const windowOf = ({ inHours, ...given }: WindowParams): ProviderLimitWindow => ({
  kind: 'fiveHour',
  model: null,
  status: 'reached',
  usedFraction: 1,
  resetsAt: brandId<IsoDateTime>({ value: new Date(NOW_MS + inHours * HOUR_MS).toISOString() }),
  ...given,
});

const resetOf = (windows: ReadonlyArray<ProviderLimitWindow>) => {
  const limits: ProviderLimits = {
    providerId: 'anthropic',
    plan: null,
    status: 'reached',
    windows,
    observedAt: brandId<IsoDateTime>({ value: new Date(NOW_MS).toISOString() }),
  };
  return limitResetAtOf({ saidResetAtMs: SAID_AT, limits, nowMs: NOW_MS });
};

describe('limitResetAtOf', () => {
  it('trusts the reached window over the time in the message', () => {
    expect(resetOf([windowOf({ inHours: 2 })])).toBe(NOW_MS + 2 * HOUR_MS);
  });

  it('waits for the last window when two are full', () => {
    expect(resetOf([windowOf({ inHours: 2 }), windowOf({ kind: 'weekly', inHours: 30 })])).toBe(
      NOW_MS + 30 * HOUR_MS,
    );
  });

  it.each([
    ['still has room', windowOf({ status: 'warning', inHours: 2 })],
    ['already reset', windowOf({ inHours: -1 })],
    ['holds one model only', windowOf({ kind: 'weeklyModel', model: 'Opus', inHours: 90 })],
  ])('reads the message when the window %s', (_reason, window) => {
    expect(resetOf([window])).toBe(SAID_AT);
  });

  it('reads the message when no limits were read', () => {
    expect(limitResetAtOf({ saidResetAtMs: SAID_AT, limits: undefined, nowMs: NOW_MS })).toBe(
      SAID_AT,
    );
    expect(limitResetAtOf({ saidResetAtMs: null, limits: undefined, nowMs: NOW_MS })).toBeNull();
  });
});
