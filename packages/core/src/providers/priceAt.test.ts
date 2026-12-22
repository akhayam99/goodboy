import { describe, expect, it } from 'vitest';
import type { ModelPrice } from '@goodboy/types';
import { priceAt } from './priceAt';

const PRICE: ModelPrice = {
  inputPerMtok: 1,
  outputPerMtok: 2,
  cachedInputPerMtok: 0.1,
  changes: [
    { from: '2027-06-01T00:00:00Z', inputPerMtok: 3, outputPerMtok: 4 },
    { from: '2027-01-01T00:00:00Z', inputPerMtok: 2, outputPerMtok: 3, cachedInputPerMtok: 0.2 },
  ],
};

describe('priceAt', () => {
  it('keeps the base rate before the first change', () => {
    expect(priceAt({ price: PRICE, at: Date.parse('2026-12-31T23:59:59Z') })).toBe(PRICE);
  });

  it('takes the latest change that has started, whatever the list order', () => {
    const mid = priceAt({ price: PRICE, at: Date.parse('2027-03-01T00:00:00Z') });
    expect(mid).toMatchObject({ inputPerMtok: 2, outputPerMtok: 3, cachedInputPerMtok: 0.2 });
    const late = priceAt({ price: PRICE, at: Date.parse('2027-06-01T00:00:00Z') });
    expect(late).toMatchObject({ inputPerMtok: 3, outputPerMtok: 4 });
    expect(late.cachedInputPerMtok).toBeUndefined();
  });

  it('returns a row without changes as is', () => {
    const plain: ModelPrice = { inputPerMtok: 1, outputPerMtok: 2 };
    expect(priceAt({ price: plain, at: Date.now() })).toBe(plain);
  });
});
