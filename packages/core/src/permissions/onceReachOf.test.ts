import { describe, expect, it } from 'vitest';
import { onceReachOf } from './onceReachOf';
import { oncePatternText } from './permissionActionPatterns';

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
  ])('of %s covers the call that was shown and not another', (toolName, shown, other) => {
    expect(onceReachOf({ toolName, input: shown, isReadOnly: false })).toBe('call');
    expect(oncePatternText({ toolName, input: other })).not.toBe(
      oncePatternText({ toolName, input: shown }),
    );
  });

  it.each([
    ['Grep', { pattern: 'refund', path: '/work/ledger-core/src' }],
    ['Glob', { pattern: '*.ts' }],
    ['Odd tool (x)', { a: 1 }],
  ])('of %s lasts until the turn ends, since no rule names that call', (toolName, input) => {
    expect(onceReachOf({ toolName, input, isReadOnly: false })).toBe('turn');
  });

  it('of a web page lasts until the turn ends in Read only, where the hook is ignored', () => {
    const input = { url: 'https://acme.test/docs' };
    expect(onceReachOf({ toolName: 'WebFetch', input, isReadOnly: true })).toBe('turn');
  });

  it('of one file to read is that file', () => {
    const input = { file_path: '/work/ledger-core/README.md' };
    expect(onceReachOf({ toolName: 'Read', input, isReadOnly: true })).toBe('call');
  });
});
