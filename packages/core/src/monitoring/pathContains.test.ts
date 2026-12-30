import { describe, expect, it } from 'vitest';
import { pathContains } from './pathContains';

describe('pathContains', () => {
  it.each([
    ['/work/ledger-core', '/work/ledger-core/src/a.ts', true],
    ['/work/ledger-core/', '/work/ledger-core', true],
    ['/work/ledger-core', '/work/ledger-core-secret/a.ts', false],
    ['/work/ledger-core', '/work/Ledger-Core/a.ts', false],
    ['C:\\work', 'c:/Work/ledger-core', true],
    ['C:\\work', 'C:\\work-secret\\a.ts', false],
    ['C:\\', 'C:\\work', true],
    ['C:\\work', 'D:\\work\\a.ts', false],
    ['', '/work', false],
  ])('%s holds %s: %s', (root, path, isInside) => {
    expect(pathContains({ root, path })).toBe(isInside);
  });
});
