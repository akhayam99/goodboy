import { describe, expect, it } from 'vitest';
import { withoutMoneyWords } from './withoutMoneyWords';

describe('money said aloud', () => {
  it.each([
    ['five dollars', 'five'],
    ['dieci dollari', 'dieci'],
    ['$20', '20'],
    ['twenty', 'twenty'],
  ])('reads the amount in %s', (text, expected) => {
    expect(withoutMoneyWords({ text })).toBe(expected);
  });
});
