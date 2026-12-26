// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseSpendLimit } from './parseSpendLimit';
import { spendLimitDoubtOf } from './spendLimitDoubtOf';

describe('parseSpendLimit', () => {
  it.each([
    ['2.50', 2.5],
    ['2,50', 2.5],
    ['1,5', 1.5],
    ['1.5', 1.5],
    [' 7 ', 7],
    [' 12.5 ', 12.5],
    ['0.01', 0.01],
    ['0,125', 0.125],
    ['1000', 1000],
    ['1,000.50', 1000.5],
    ['1.000,50', 1000.5],
    ['1,000,000', 1_000_000],
    ['1.000.000', 1_000_000],
  ])('reads %s as %s dollars', (draft, usd) => {
    expect(parseSpendLimit({ draft })).toBe(usd);
    expect(spendLimitDoubtOf({ draft })).toBeNull();
  });

  it.each(['', '   ', '0', '-3', '2.5abc', 'abc', '1e3', '0x10', '.', '1,00,000', '1,000.500'])(
    'refuses %j',
    (draft) => {
      expect(parseSpendLimit({ draft })).toBeNull();
    },
  );

  it.each([
    ['1,000', '1,000 can mean 1000 or 1. Write one of the two.'],
    ['1.000', '1.000 can mean 1000 or 1. Write one of the two.'],
    [' 12.500 ', '12.500 can mean 12500 or 12.5. Write one of the two.'],
    ['1,234', '1,234 can mean 1234 or 1.23. Write one of the two.'],
  ])('refuses %s and says the two amounts it can mean', (draft, words) => {
    expect(parseSpendLimit({ draft })).toBeNull();
    expect(spendLimitDoubtOf({ draft })).toBe(words);
  });

  it.each(['1,000', '1.000', '1,234', '9.999', '12,005', '100,001', '999.999'])(
    'accepts both amounts it offers for %s',
    (draft) => {
      const [, first = '', second = ''] =
        /can mean (\S+) or (\S+)\. Write/.exec(spendLimitDoubtOf({ draft }) ?? '') ?? [];

      expect(parseSpendLimit({ draft: first })).toBe(Number(first));
      expect(parseSpendLimit({ draft: second })).toBe(Number(second));
    },
  );
});
