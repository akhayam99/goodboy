import { brandId, type IsoDateTime, type ProviderId, type ProviderLimits } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { providersProvenOpen } from './providersProvenOpen';

const OBSERVED = '2026-12-09T08:00:00.000Z';
const OBSERVED_MS = Date.parse(OBSERVED);

const limits: Partial<Record<ProviderId, ProviderLimits>> = {
  anthropic: {
    providerId: 'anthropic',
    plan: 'Max',
    status: 'reached',
    windows: [],
    observedAt: brandId<IsoDateTime>({ value: OBSERVED }),
  },
};

describe('providersProvenOpen', () => {
  it('trusts a clean run that ended after the reading was observed', () => {
    const runs = [{ provider: 'anthropic', cleanTurns: 2, lastEndedAtMs: OBSERVED_MS + 1000 }];
    expect(providersProvenOpen({ limits, runs, strikes: {} })).toEqual(['anthropic']);
  });

  it('keeps a reading no run has outlived', () => {
    const runs = [{ provider: 'anthropic', cleanTurns: 2, lastEndedAtMs: OBSERVED_MS - 1000 }];
    expect(providersProvenOpen({ limits, runs, strikes: {} })).toEqual([]);
  });

  it('keeps a reading when the last run on the provider failed', () => {
    const runs = [{ provider: 'anthropic', cleanTurns: 0, lastEndedAtMs: OBSERVED_MS + 1000 }];
    expect(providersProvenOpen({ limits, runs, strikes: {} })).toEqual([]);
  });

  it('keeps a reading when a rate limit hit after the last clean run', () => {
    const runs = [{ provider: 'anthropic', cleanTurns: 2, lastEndedAtMs: OBSERVED_MS + 1000 }];
    const strikes = { anthropic: OBSERVED_MS + 2000 };
    expect(providersProvenOpen({ limits, runs, strikes })).toEqual([]);
  });

  it('ignores runs of another provider', () => {
    const runs = [{ provider: 'codex', cleanTurns: 2, lastEndedAtMs: OBSERVED_MS + 1000 }];
    expect(providersProvenOpen({ limits, runs, strikes: {} })).toEqual([]);
  });
});
