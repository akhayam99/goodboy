import { describe, expect, it } from 'vitest';
import { NO_ONCE_LIMITS, onceReachOf, onceWordsOf } from './onceReachOf';
import { oncePatternText } from './permissionActionPatterns';

const READ_ONLY = { isReadOnly: true, isNameOnly: false };

describe('an allow once', () => {
  it.each([
    ['mcp__payments__refund', { amount: 10 }, { amount: 90_000 }],
    ['WebFetch', { url: 'https://acme.test/docs' }, { url: 'https://other.test/?key=1' }],
    [
      'Edit',
      { file_path: '/work/a.ts', old_string: '1', new_string: '2' },
      { file_path: '/work/a.ts', old_string: '1', new_string: '3' },
    ],
    ['Bash', { command: 'pnpm test' }, { command: 'pnpm test --all' }],
    ['Glob', { pattern: '*.ts' }, { pattern: '**' }],
    ['Grep', { pattern: 'x', path: 'src' }, { pattern: 'x', path: '\\\\harborline\\share' }],
  ])('of %s covers the call that was shown and not another', (toolName, shown, other) => {
    expect(onceReachOf({ toolName, input: shown, limits: NO_ONCE_LIMITS })).toBe('call');
    expect(oncePatternText({ toolName, input: other })).not.toBe(
      oncePatternText({ toolName, input: shown }),
    );
  });

  it.each([
    ['Grep', { pattern: 'refund', path: '/work/ledger-core/src' }],
    ['Glob', { pattern: '*.ts', path: 'C:\\work\\ledger-core' }],
    ['Odd tool (x)', { a: 1 }],
  ])('of %s lasts until the turn ends, since no rule names that call', (toolName, input) => {
    expect(onceReachOf({ toolName, input, limits: NO_ONCE_LIMITS })).toBe('turn');
  });

  it('of a web page lasts until the turn ends in Read only, where the hook is ignored', () => {
    const input = { url: 'https://acme.test/docs' };
    expect(onceReachOf({ toolName: 'WebFetch', input, limits: READ_ONLY })).toBe('turn');
  });

  it('of one file to read is that file', () => {
    const input = { file_path: '/work/ledger-core/README.md' };
    expect(onceReachOf({ toolName: 'Read', input, limits: READ_ONLY })).toBe('call');
  });

  it('of a command is one call, and lasts the turn where only a rule can carry it', () => {
    const ask = { toolName: 'Bash', input: { command: 'git status' } };
    expect(onceReachOf({ ...ask, limits: NO_ONCE_LIMITS })).toBe('call');
    expect(onceWordsOf({ ...ask, limits: READ_ONLY }).allowLabel).toBe(
      'Allow this command until this turn ends',
    );
  });

  it('of an agent that compares names only lasts until the turn ends, and says so', () => {
    const limits = { isReadOnly: false, isNameOnly: true };
    const words = onceWordsOf({ toolName: 'execute', input: { command: 'pnpm test' }, limits });
    expect(words).toEqual({
      isForTurn: true,
      subject: 'execute',
      allowLabel: 'Allow execute until this turn ends',
    });
  });

  it('names the folder of a search, and cuts a very long tool name', () => {
    const input = { pattern: 'refund', path: '/work/ledger-core/apps/billing' };
    expect(onceWordsOf({ toolName: 'Grep', input, limits: NO_ONCE_LIMITS }).allowLabel).toBe(
      'Allow reads in apps/billing until this turn ends',
    );
    const limits = { isReadOnly: false, isNameOnly: true };
    const { allowLabel } = onceWordsOf({ toolName: 'x'.repeat(300), input: {}, limits });
    expect(allowLabel.length).toBeLessThan(90);
  });
});
