import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdCommand } from './cdCommand';
import { commandThen } from './commandThen';
import { shellWord } from './shellWord';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a command typed for a person', () => {
  it('enters a folder and goes on only when that worked', () => {
    const first = cdCommand({ word: shellWord({ text: '/work/payments-api' }) });

    expect(commandThen({ first, next: 'pnpm test' })).toBe('cd /work/payments-api && pnpm test');
  });

  it('says the same in words every PowerShell reads', () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS });
    const first = cdCommand({ word: shellWord({ text: "C:\\work\\Acme's repo" }) });

    expect(commandThen({ first, next: 'pnpm test' })).toBe(
      "cd 'C:\\work\\Acme''s repo'; if ($?) { pnpm test }",
    );
  });

  it('never lets PowerShell read a folder name as a pattern', () => {
    vi.stubGlobal('navigator', { userAgent: WINDOWS });

    expect(cdCommand({ word: shellWord({ text: 'app\\[id]' }) })).toBe(
      "cd -LiteralPath 'app\\[id]'",
    );
    expect(cdCommand({ word: shellWord({ text: 'C:\\work\\a`b' }) })).toBe(
      "cd -LiteralPath 'C:\\work\\a`b'",
    );
    expect(cdCommand({ word: shellWord({ text: 'C:\\work\\ledger-core' }) })).toBe(
      'cd C:\\work\\ledger-core',
    );
  });

  it('quotes the signs PowerShell gives a meaning to', () => {
    expect(shellWord({ text: '@acme/ledger-core' })).toBe('@acme/ledger-core');

    vi.stubGlobal('navigator', { userAgent: WINDOWS });
    for (const text of ['@acme/ledger-core', 'a,b', '-x.y', '%TEMP%', '$HOME', '']) {
      expect(shellWord({ text })).toBe(`'${text}'`);
    }
  });

  it('drops control characters on every system', () => {
    expect(shellWord({ text: 'a\nb' })).toBe("'a b'");
    vi.stubGlobal('navigator', { userAgent: WINDOWS });
    expect(shellWord({ text: 'a\rb' })).toBe("'a b'");
  });
});
