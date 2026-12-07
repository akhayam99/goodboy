import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import type { HelperSpend } from '../timeline/leadSpendOf';
import { leadSpendRowsOf } from './leadSpendRowsOf';

type HelperParams = {
  readonly name: string;
  readonly usd: number;
};

const helperOf = ({ name, usd }: HelperParams): HelperSpend => ({
  agentId: brandId<AgentId>({ value: `agent-${name.toLowerCase()}` }),
  name,
  usd,
});

type SpendParams = {
  readonly ownUsd: number;
  readonly runUsd: number;
  readonly isForRequest?: boolean;
  readonly helpers?: ReadonlyArray<HelperSpend>;
};

const spendOf = ({ ownUsd, runUsd, isForRequest = false, helpers = [] }: SpendParams) => ({
  ownUsd,
  runUsd,
  hasHelpers: true,
  isForRequest,
  helpers,
});

type RowsParams = {
  readonly spend: ReturnType<typeof spendOf>;
};

const rowsOf = ({ spend }: RowsParams) =>
  leadSpendRowsOf({ spend }).rows.map((row) => [row.label, row.value, row.isWarning]);

describe('leadSpendRowsOf', () => {
  it('says the total once on top, then the Lead with its share, then each agent by cost', () => {
    const spend = spendOf({
      ownUsd: 3.9,
      runUsd: 10.04,
      helpers: [
        helperOf({ name: 'Implementer', usd: 4.14 }),
        helperOf({ name: 'Reviewer', usd: 2 }),
      ],
    });
    const figures = leadSpendRowsOf({ spend });

    expect(figures.chip).toBe('$10.04');
    expect(figures.totalLabel).toBe('This run');
    expect(rowsOf({ spend })).toEqual([
      ['Lead', '$3.90 · 39%', true],
      ['Implementer', '$4.14', false],
      ['Reviewer', '$2.00', false],
    ]);
  });

  it('keeps the three costliest agents and folds the rest into n more', () => {
    const spend = spendOf({
      ownUsd: 1,
      runUsd: 7,
      helpers: [
        helperOf({ name: 'Planner', usd: 2 }),
        helperOf({ name: 'Implementer', usd: 1.5 }),
        helperOf({ name: 'Reviewer', usd: 1.25 }),
        helperOf({ name: 'Tester', usd: 1 }),
        helperOf({ name: 'Writer', usd: 0.25 }),
        helperOf({ name: 'Idle', usd: 0 }),
      ],
    });

    expect(rowsOf({ spend }).slice(1)).toEqual([
      ['Planner', '$2.00', false],
      ['Implementer', '$1.50', false],
      ['Reviewer', '$1.25', false],
      ['2 more', '$1.25', false],
    ]);
  });

  it('counts from the last message as this request', () => {
    const spend = spendOf({
      ownUsd: 1.8,
      runUsd: 10,
      isForRequest: true,
      helpers: [helperOf({ name: 'Implementer', usd: 8.2 })],
    });
    const figures = leadSpendRowsOf({ spend });

    expect(figures.totalLabel).toBe('This request');
    expect(figures.rows[0]).toMatchObject({ value: '$1.80 · 18%', isWarning: false });
  });

  it('adds no split when only the Lead spent, even with agents in the run', () => {
    const figures = leadSpendRowsOf({
      spend: spendOf({ ownUsd: 3.9, runUsd: 3.9, helpers: [helperOf({ name: 'Idle', usd: 0 })] }),
    });

    expect(figures.rows).toEqual([]);
  });

  it('shows zero dollars before any spend', () => {
    const figures = leadSpendRowsOf({ spend: spendOf({ ownUsd: 0, runUsd: 0 }) });

    expect(figures.chip).toBe('$0');
    expect(figures.rows).toEqual([]);
  });
});
