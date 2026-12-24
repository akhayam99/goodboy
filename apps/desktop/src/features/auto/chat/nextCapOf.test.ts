// @vitest-environment node
import { AUTO_TURN_CEILING_USD, type AutoBudgetFacts } from '@goodboy/core/auto';
import { describe, expect, it } from 'vitest';
import { nextCapOf } from './nextCapOf';

type FactsParams = {
  readonly spentUsd: number;
};

const CAP_USD = 5;

const factsOf = ({ spentUsd }: FactsParams): AutoBudgetFacts => ({
  capUsd: CAP_USD,
  spentUsd,
  reservedUsd: 0,
  remainingUsd: CAP_USD - spentUsd,
  hasEstimate: false,
});

describe('nextCapOf', () => {
  it.each([
    { spentUsd: 4, raisedUsd: 10 },
    { spentUsd: 5, raisedUsd: 10 },
    { spentUsd: 9.8, raisedUsd: 15 },
    { spentUsd: 12, raisedUsd: 15 },
  ])('leaves room for one answer after $spentUsd spent', ({ spentUsd, raisedUsd }) => {
    const next = nextCapOf({ facts: factsOf({ spentUsd }), capUsd: CAP_USD });

    expect(next).toBe(raisedUsd);
    expect(next - spentUsd).toBeGreaterThanOrEqual(AUTO_TURN_CEILING_USD);
  });
});
