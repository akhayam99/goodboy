import { describe, expect, it } from 'vitest';
import type { ProviderUsage } from '@goodboy/types';
import { computeGeminiCostUsd } from './cost';

const LAUNCH_RATE_DAY = Date.parse('2026-12-22T00:00:00Z');

describe('computeGeminiCostUsd', () => {
  it('bills cache creation at 1.25 times the input rate', () => {
    const usage: ProviderUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cachedInputTokens: 0,
      cacheCreationInputTokens: 200_000,
      estimatedCostUsd: 0,
    };

    expect(computeGeminiCostUsd({ usage, model: 'gemini-3.1-pro' })).toBeCloseTo(0.5);
  });

  it('bills the flash models at the published 0.75 and 3.75 rates', () => {
    const usage: ProviderUsage = {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      cachedInputTokens: 0,
      estimatedCostUsd: 0,
    };

    expect(
      computeGeminiCostUsd({ usage, model: 'gemini-3.8-flash', at: LAUNCH_RATE_DAY }),
    ).toBeCloseTo(4.5);
    expect(
      computeGeminiCostUsd({ usage, model: 'gemini-3.7-flash', at: LAUNCH_RATE_DAY }),
    ).toBeCloseTo(4.5);
    expect(
      computeGeminiCostUsd({ usage, model: 'gemini-3.6-flash', at: LAUNCH_RATE_DAY }),
    ).toBeCloseTo(4.5);
    expect(computeGeminiCostUsd({ usage, model: 'gemini-3.5-flash', at: LAUNCH_RATE_DAY })).toBe(0);
  });

  it.each([
    { at: '2026-12-31T23:59:59Z', cost: 4.5 },
    { at: '2027-01-01T00:00:00Z', cost: 9 },
  ])('bills a flash turn dated $at at $cost per million in and out', ({ at, cost }) => {
    const usage: ProviderUsage = {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      cachedInputTokens: 0,
      estimatedCostUsd: 0,
    };

    for (const model of ['gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-3.8-flash']) {
      expect(computeGeminiCostUsd({ usage, model, at: Date.parse(at) })).toBeCloseTo(cost);
    }
  });

  it.each([
    { at: '2026-12-31T12:00:00Z', cost: 0.075 },
    { at: '2027-01-01T12:00:00Z', cost: 0.15 },
  ])('bills the flash cache rate of a turn dated $at at $cost', ({ at, cost }) => {
    const usage: ProviderUsage = {
      inputTokens: 1_000_000,
      outputTokens: 0,
      cachedInputTokens: 1_000_000,
      estimatedCostUsd: 0,
    };

    expect(
      computeGeminiCostUsd({ usage, model: 'gemini-3.8-flash', at: Date.parse(at) }),
    ).toBeCloseTo(cost);
  });

  it.each([
    { model: 'gemini-4-neon', cost: 18.15 },
    { model: 'gemini-4-carbon', cost: 24.2 },
    { model: 'gemini-4-hydrogen', cost: 9.075 },
  ])('bills $model at the rate Google lists per million tokens', ({ model, cost }) => {
    const usage: ProviderUsage = {
      inputTokens: 2_000_000,
      outputTokens: 1_000_000,
      cachedInputTokens: 1_000_000,
      estimatedCostUsd: 0,
    };

    expect(computeGeminiCostUsd({ usage, model })).toBeCloseTo(cost);
  });
});
