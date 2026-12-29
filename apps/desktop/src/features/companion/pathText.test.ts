// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { withoutAbsolutePaths } from './pathText';

describe('withoutAbsolutePaths', () => {
  it.each([
    ['open /work/ledger-core/src/a.ts', 'open a.ts'],
    ['open C:\\work\\ledger-core\\src\\a.ts', 'open a.ts'],
    ['open C:\\Users\\Rowan Vale\\ledger-core\\src\\a.ts now', 'open a.ts now'],
    ['open c:/Users/Rowan Vale/ledger-core/a.ts', 'open a.ts'],
    ['type "C:\\Users\\Rowan Vale\\ledger-core\\a.ts"', 'type "a.ts"'],
    ['keep src/a.ts', 'keep src/a.ts'],
  ])('%s reads %s', (text, sent) => {
    expect(withoutAbsolutePaths({ text })).toBe(sent);
  });
});
