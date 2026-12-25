// @vitest-environment node
import {
  brandId,
  type IsoDateTime,
  type ProviderLimits,
  type ProviderPolicy,
} from '@goodboy/types';
import type { ProviderAvailability, ProviderFailureMark } from '@goodboy/core/providers';
import { describe, expect, it } from 'vitest';
import { providerOutageOf } from './providerOutageOf';

const NOW = Date.UTC(2026, 11, 25, 13, 27);
const RESET = NOW + 90 * 60 * 1000;

type LimitsParams = {
  readonly status: 'ok' | 'reached';
  readonly observedAt?: number;
};

const iso = (at: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(at).toISOString() });

const limitsOf = ({ status, observedAt = NOW }: LimitsParams): ProviderLimits => ({
  providerId: 'codex',
  plan: 'plus',
  status,
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status,
      usedFraction: status === 'reached' ? 1 : 0.2,
      resetsAt: iso(RESET),
    },
  ],
  observedAt: iso(observedAt),
});

type MarkedParams = Pick<ProviderFailureMark, 'failure' | 'resetAtMs'>;

const marked = (mark: MarkedParams): { readonly codex: ProviderAvailability } => ({
  codex: {
    state: 'unknown',
    checkedAt: null,
    nextCheckAt: null,
    failure: { ...mark, at: NOW - 60_000 },
  },
});

const base = { providerId: 'codex', policy: null, nowMs: NOW } as const;

describe('providerOutageOf', () => {
  it('is null for a provider nothing is known against', () => {
    expect(providerOutageOf({ ...base, state: {} })).toBeNull();
    expect(
      providerOutageOf({
        ...base,
        state: { providerLimits: { codex: limitsOf({ status: 'ok' }) } },
      }),
    ).toBeNull();
  });

  it('reads a used up limit with its reset, and leaves the last word to the provider', () => {
    expect(
      providerOutageOf({
        ...base,
        state: { providerLimits: { codex: limitsOf({ status: 'reached' }) } },
      }),
    ).toMatchObject({ cause: { kind: 'usage_limit', resetAtMs: RESET }, isRefused: false });
  });

  it('keeps a provider the person pays for beyond the limit', () => {
    const policy: ProviderPolicy = [{ id: 'codex', state: 'on', keepAfterLimit: true }];

    expect(
      providerOutageOf({
        ...base,
        policy,
        state: { providerLimits: { codex: limitsOf({ status: 'reached' }) } },
      }),
    ).toBeNull();
  });

  it('is refused until the time the provider named', () => {
    expect(
      providerOutageOf({
        ...base,
        state: {
          providerCooldowns: { codex: RESET },
          providerAvailability: marked({ failure: 'usage_limit', resetAtMs: RESET }),
        },
      }),
    ).toMatchObject({ cause: { kind: 'usage_limit', resetAtMs: RESET }, isRefused: true });
  });

  it('opens again on a later reading that shows room', () => {
    expect(
      providerOutageOf({
        ...base,
        state: {
          providerCooldowns: { codex: RESET },
          providerAvailability: marked({ failure: 'usage_limit', resetAtMs: RESET }),
          providerLimits: { codex: limitsOf({ status: 'ok' }) },
        },
      }),
    ).toBeNull();
  });

  it('names a sign-in and a short wait for what they are', () => {
    expect(
      providerOutageOf({
        ...base,
        state: { providerAvailability: marked({ failure: 'authentication' }) },
      }),
    ).toMatchObject({ cause: { kind: 'authentication' }, isRefused: false });
    expect(
      providerOutageOf({
        ...base,
        state: {
          providerCooldowns: { codex: NOW + 30_000 },
          providerAvailability: marked({ failure: 'rate_limit' }),
        },
      }),
    ).toMatchObject({ cause: { kind: 'rate_limit' }, isRefused: false });
  });
});
