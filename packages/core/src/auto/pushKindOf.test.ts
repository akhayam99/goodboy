import { describe, expect, it } from 'vitest';
import { pushKindOf } from './pushKindOf';
import type { RemoteRead } from './remoteWatch';

const at = (sha: string): RemoteRead => ({ kind: 'sha', branch: 'ak/ledger-export', sha });

describe('pushKindOf', () => {
  it('is a first push when origin has no such branch', () => {
    expect(
      pushKindOf({
        remote: { kind: 'absent', branch: 'ak/ledger-export' },
        sha: 'abc123',
        isAncestor: null,
      }),
    ).toBe('first');
  });

  it('is a plain push when origin is the pushed commit or one of its ancestors', () => {
    expect(pushKindOf({ remote: at('abc123'), sha: 'abc123', isAncestor: false })).toBe('plain');
    expect(pushKindOf({ remote: at('base000'), sha: 'abc123', isAncestor: true })).toBe('plain');
  });

  it('is a lease push on any other online commit, and when ancestry could not be read', () => {
    expect(pushKindOf({ remote: at('remote111'), sha: 'abc123', isAncestor: false })).toBe('lease');
    expect(pushKindOf({ remote: at('remote111'), sha: 'abc123', isAncestor: null })).toBe('lease');
  });

  it('is plain when origin was not read, so git itself refuses a push that is not fast forward', () => {
    expect(pushKindOf({ remote: { kind: 'unknown' }, sha: 'abc123', isAncestor: null })).toBe(
      'plain',
    );
    expect(pushKindOf({ remote: null, sha: 'abc123', isAncestor: null })).toBe('plain');
  });
});
