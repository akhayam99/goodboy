import { describe, expect, it } from 'vitest';
import { baseNameOf } from './baseNameOf';

describe('baseNameOf', () => {
  it('reads the last name of a unix path and keeps a backslash as part of the name', () => {
    expect(baseNameOf({ path: '/repos/ledger-core/.goodboy/worktrees/gb-7k2q9x' })).toBe(
      'gb-7k2q9x',
    );
    expect(baseNameOf({ path: '/usr/local/bin/node' })).toBe('node');
    expect(baseNameOf({ path: '/tmp/odd\\name' })).toBe('odd\\name');
    expect(baseNameOf({ path: 'node' })).toBe('node');
    expect(baseNameOf({ path: '' })).toBe('');
  });

  it('reads the last name of a windows path with either separator', () => {
    expect(baseNameOf({ path: 'C:\\Program Files\\nodejs\\node.exe' })).toBe('node.exe');
    expect(baseNameOf({ path: 'C:\\Users\\acme\\.goodboy\\wt\\a1b2c3d4\\gb-7k2q9x' })).toBe(
      'gb-7k2q9x',
    );
    expect(baseNameOf({ path: 'C:\\repos\\ledger-core/.goodboy/worktrees/gb-7k2q9x' })).toBe(
      'gb-7k2q9x',
    );
    expect(baseNameOf({ path: '\\\\harborline\\share\\notify-relay\\' })).toBe('notify-relay');
    expect(baseNameOf({ path: '\\\\?\\C:\\repos\\payments-api' })).toBe('payments-api');
  });
});
