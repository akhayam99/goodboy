import { describe, expect, it } from 'vitest';
import { looksLikeId } from './looksLikeId';

describe('looksLikeId', () => {
  it.each([
    ['/work/ledger-core', true],
    ['~/Code/ledger-core', true],
    ['C:\\work\\ledger-core', true],
    ['d:/work/ledger-core', true],
    ['~\\ledger-core', true],
    ['ledger-core', false],
    ['C: the third option', false],
  ])('%s: %s', (value, isId) => {
    expect(looksLikeId({ value })).toBe(isId);
  });
});
