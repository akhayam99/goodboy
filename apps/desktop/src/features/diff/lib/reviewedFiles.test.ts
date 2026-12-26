// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import type { DiffView, MountId, SessionId } from '@goodboy/types';
import {
  readReviewedMap,
  reviewedKeyOf,
  saveReviewedContents,
  viewedStateOf,
} from './reviewedFiles';

const SESSION = 'session-1' as SessionId;
const LEDGER_MOUNT = 'mount-ledger' as MountId;
const RELAY_MOUNT = 'mount-relay' as MountId;
const BRANCH: DiffView = { kind: 'branch' };
const PATH = 'src/ledger/ledger.ts';

const keyOf = (extra: Partial<Parameters<typeof reviewedKeyOf>[0]> = {}): string | null =>
  reviewedKeyOf({ sessionId: SESSION, view: BRANCH, mountId: LEDGER_MOUNT, ...extra });

const mark = (key: string | null, content = 'aa11') =>
  saveReviewedContents({ key, current: {}, contents: new Map([[PATH, content]]), at: 1 });

afterEach(() => {
  localStorage.clear();
});

describe('viewedStateOf', () => {
  it('is none until marked, viewed on the same content and stale on another', () => {
    const map = { [PATH]: { content: 'aa11', at: 1 } };

    expect(viewedStateOf({ path: PATH, map: {}, content: 'aa11' })).toBe('none');
    expect(viewedStateOf({ path: PATH, map, content: 'aa11' })).toBe('viewed');
    expect(viewedStateOf({ path: PATH, map, content: 'bb22' })).toBe('stale');
  });

  it('is checking while the content is not read, and never viewed', () => {
    expect(
      viewedStateOf({ path: PATH, map: { [PATH]: { content: 'aa11', at: 1 } }, content: null }),
    ).toBe('checking');
  });

  it('is none for a mark saved with the counts only, whatever the counts say', () => {
    expect(viewedStateOf({ path: PATH, map: { [PATH]: 'modified:3:1' }, content: 'aa11' })).toBe(
      'none',
    );
  });
});

describe('reviewed map storage', () => {
  it('keeps one map per mount and per view', () => {
    mark(keyOf());

    expect(readReviewedMap({ key: keyOf() })).toEqual({ [PATH]: { content: 'aa11', at: 1 } });
    expect(readReviewedMap({ key: keyOf({ mountId: RELAY_MOUNT }) })).toEqual({});
    expect(readReviewedMap({ key: keyOf({ mountId: null }) })).toEqual({});
    expect(readReviewedMap({ key: keyOf({ view: { kind: 'working', scope: 'all' } }) })).toEqual(
      {},
    );
  });

  it('merges into what is saved now, not into what this window remembers', () => {
    mark(keyOf());
    const saved = saveReviewedContents({
      key: keyOf(),
      current: {},
      contents: new Map([['src/ledger/totals.ts', 'cc33']]),
      at: 2,
    });

    expect(saved).toEqual({
      [PATH]: { content: 'aa11', at: 1 },
      'src/ledger/totals.ts': { content: 'cc33', at: 2 },
    });
    expect(readReviewedMap({ key: keyOf() })).toEqual(saved);
  });

  it('keeps the marks in memory only without a session', () => {
    const key = keyOf({ sessionId: null });

    expect(key).toBeNull();
    expect(mark(key)).toEqual({ [PATH]: { content: 'aa11', at: 1 } });
    expect(localStorage.length).toBe(0);
  });
});
