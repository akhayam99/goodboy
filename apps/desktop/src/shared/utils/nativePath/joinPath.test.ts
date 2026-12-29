import { describe, expect, it } from 'vitest';
import { joinPath } from './joinPath';

describe('joinPath', () => {
  it('joins a unix path exactly like the template string it replaced', () => {
    const rootPath = '/repos/ledger-core';
    expect(joinPath({ base: rootPath, parts: ['.goodboy', 'worktrees'] })).toBe(
      `${rootPath}/.goodboy/worktrees`,
    );
    expect(joinPath({ base: '/repos/notify-relay/', parts: ['gb-1'] })).toBe(
      '/repos/notify-relay//gb-1',
    );
  });

  it('joins a windows path with the separator the base already uses', () => {
    expect(joinPath({ base: 'C:\\repos\\ledger-core', parts: ['.goodboy', 'worktrees'] })).toBe(
      'C:\\repos\\ledger-core\\.goodboy\\worktrees',
    );
    expect(joinPath({ base: 'C:\\repos\\ledger-core\\', parts: ['\\gb-1\\'] })).toBe(
      'C:\\repos\\ledger-core\\gb-1',
    );
    expect(joinPath({ base: 'C:/repos/payments-api', parts: ['gb-1'] })).toBe(
      'C:/repos/payments-api/gb-1',
    );
    expect(joinPath({ base: 'C:\\', parts: ['repos'] })).toBe('C:\\repos');
    expect(joinPath({ base: 'C:\\repos', parts: ['.goodboy/files/a.png'] })).toBe(
      'C:\\repos\\.goodboy\\files\\a.png',
    );
  });
});
