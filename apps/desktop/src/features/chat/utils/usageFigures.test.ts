// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { TurnFooterData } from '../components/TurnFooter/useTurnFooter';
import { usageFigures } from './usageFigures';

type HeldParams = Readonly<{ contextTokens: number | null }>;

const dataOf = ({ contextTokens }: HeldParams): TurnFooterData => ({
  provider: 'anthropic',
  model: 'claude-opus-5-6',
  effort: null,
  route: null,
  inputTokens: 10,
  outputTokens: 10,
  cachedInputTokens: 0,
  cacheCreationInputTokens: 0,
  contextTokens,
  estimatedCostUsd: null,
  premiumRequests: null,
});

describe('usageFigures', () => {
  it('counts a chat up to the point where the provider shortens it', () => {
    expect(usageFigures({ data: dataOf({ contextTokens: 100_000 }) }).contextWindow).toBe(400_000);
    expect(usageFigures({ data: dataOf({ contextTokens: null }) }).contextWindow).toBe(400_000);
  });

  it('counts a chat already past that point against the whole window', () => {
    expect(usageFigures({ data: dataOf({ contextTokens: 500_000 }) }).contextWindow).toBe(
      1_000_000,
    );
  });
});
