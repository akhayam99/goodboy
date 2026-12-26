import { describe, expect, it } from 'vitest';
import { tryCountTextOf } from './tryCountTextOf';

describe('tryCountTextOf', () => {
  it.each([
    [0, null],
    [1, '2nd try'],
    [2, '3rd try'],
    [3, '4th try'],
    [10, '11th try'],
    [20, '21st try'],
  ])('counts %i earlier tries as %s', (triesCount, text) => {
    expect(tryCountTextOf({ triesCount })).toBe(text);
  });
});
