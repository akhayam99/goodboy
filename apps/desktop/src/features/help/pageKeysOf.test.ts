import { describe, expect, it } from 'vitest';
import { pageKeysOf } from './pageKeysOf';

const OVERVIEW_KEYS = ['session.linkWork', 'move.notNow'];

describe('the keys Help lists for a page', () => {
  it('puts the keys of a session Overview with the session', () => {
    expect(pageKeysOf({ place: null })).toEqual(expect.arrayContaining(OVERVIEW_KEYS));
  });

  it('names no key of a session on the Board, which has none of its own', () => {
    expect(pageKeysOf({ place: 'board' })).toEqual([]);
  });
});
