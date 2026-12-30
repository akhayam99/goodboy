// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withoutAbsolutePaths } from './pathText';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('withoutAbsolutePaths', () => {
  it.each([
    ['open /work/ledger-core/src/a.ts', 'open a.ts'],
    ['open C:\\work\\ledger-core\\src\\a.ts', 'open a.ts'],
    ['open C:\\Users\\Rowan Vale\\ledger-core\\src\\a.ts now', 'open a.ts now'],
    ['open c:/Users/Rowan Vale/ledger-core/a.ts', 'open a.ts'],
    ['type "C:\\Users\\Rowan Vale\\ledger-core\\a.ts"', 'type "a.ts"'],
    ['keep src/a.ts', 'keep src/a.ts'],
  ])('%s reads %s', (text, sent) => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
    expect(withoutAbsolutePaths({ text })).toBe(sent);
  });
});
