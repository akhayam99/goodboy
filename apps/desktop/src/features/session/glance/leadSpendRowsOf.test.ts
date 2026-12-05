import { describe, expect, it } from 'vitest';
import { leadSpendRowsOf } from './leadSpendRowsOf';

type SpendParams = {
  readonly ownUsd: number;
  readonly runUsd: number;
  readonly isForRequest?: boolean;
};

const spendOf = ({ ownUsd, runUsd, isForRequest = false }: SpendParams) => ({
  ownUsd,
  runUsd,
  hasHelpers: true,
  isForRequest,
});

describe('leadSpendRowsOf', () => {
  it('says the total once on the chip and splits the Lead from its agents in the rows', () => {
    const figures = leadSpendRowsOf({ spend: spendOf({ ownUsd: 3.9, runUsd: 10.04 }) });

    expect(figures.chip).toBe('$10.04');
    expect(figures.rows.map((row) => [row.key, row.label, row.value, row.isWarning])).toEqual([
      ['total', 'This run', '$10.04', false],
      ['lead', 'Lead', '$3.90', false],
      ['agents', 'Agents', '$6.14', false],
      ['share', 'Lead share', '39%', true],
    ]);
  });

  it('counts from the last message as this request', () => {
    const figures = leadSpendRowsOf({
      spend: spendOf({ ownUsd: 1.8, runUsd: 10, isForRequest: true }),
    });

    expect(figures.rows[0]).toMatchObject({ label: 'This request', value: '$10.00' });
    expect(figures.rows.find((row) => row.key === 'share')).toMatchObject({
      value: '18%',
      isWarning: false,
    });
  });

  it('adds no split when only the Lead spent, even with agents in the run', () => {
    const figures = leadSpendRowsOf({ spend: spendOf({ ownUsd: 3.9, runUsd: 3.9 }) });

    expect(figures.rows.map((row) => row.key)).toEqual(['total']);
  });

  it('shows zero dollars before any spend', () => {
    const figures = leadSpendRowsOf({ spend: spendOf({ ownUsd: 0, runUsd: 0 }) });

    expect(figures.chip).toBe('$0');
    expect(figures.rows).toHaveLength(1);
  });
});
