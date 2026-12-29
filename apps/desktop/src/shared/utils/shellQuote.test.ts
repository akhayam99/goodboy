import { afterEach, describe, expect, it, vi } from 'vitest';
import { shellQuote } from './shellQuote';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('shellQuote', () => {
  it('wraps a plain value in single quotes', () => {
    expect(shellQuote({ value: 'fix/ledger-postings' })).toBe("'fix/ledger-postings'");
  });

  it('keeps shell metacharacters inert', () => {
    expect(shellQuote({ value: 'a;rm -rf x' })).toBe("'a;rm -rf x'");
    expect(shellQuote({ value: '$(whoami)' })).toBe("'$(whoami)'");
  });

  it('escapes embedded single quotes', () => {
    expect(shellQuote({ value: "it's" })).toBe("'it'\\''s'");
  });

  it('doubles every quote PowerShell reads as one', () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS });

    expect(shellQuote({ value: "it's $x & y" })).toBe("'it''s $x & y'");
    expect(shellQuote({ value: 'it\u2019s' })).toBe("'it\u2019\u2019s'");
  });
});
