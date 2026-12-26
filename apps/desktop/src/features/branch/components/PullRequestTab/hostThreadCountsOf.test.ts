import { describe, expect, it } from 'vitest';
import type { PrComment } from '@goodboy/types';
import type { ThreadEntry } from '../../../resolve/commentGroupsView';
import { hostThreadCountsOf } from './hostThreadCountsOf';

const BOT_THREAD: PrComment = {
  id: 'a',
  author: 'cascadia-lint[bot]',
  authorAvatarUrl: null,
  body: 'Retry cap check misses the 429 path',
  createdAt: '2026-11-07T10:00:00Z',
  url: 'https://github.com/northwind/payments-api/pull/318#a',
  source: 'review',
  resolved: false,
  threadId: 'thread-a',
};

const RESOLVED_THREAD: PrComment = { ...BOT_THREAD, id: 'b', threadId: 'thread-b', resolved: true };

const LOADED: ReadonlyArray<ThreadEntry> = [
  {
    threadId: 'thread-a',
    resolveWord: 'open',
    row: {
      thread: { stage: 'new', state: 'open', stateReason: null, originKind: 'review_comment' },
    },
  },
];

describe('hostThreadCountsOf', () => {
  it('counts an unresolved host thread head as open while the entries are not loaded', () => {
    expect(hostThreadCountsOf({ comments: [BOT_THREAD, RESOLVED_THREAD], entries: [] })).toEqual({
      open: 1,
      resolved: 0,
      needYou: 1,
    });
  });

  it('keeps the host heads while only a local note has loaded', () => {
    const note: ThreadEntry = {
      threadId: 'note-a',
      resolveWord: 'open',
      row: {
        thread: { stage: 'new', state: 'open', stateReason: null, originKind: 'diff_comment' },
      },
    };
    expect(hostThreadCountsOf({ comments: [BOT_THREAD], entries: [note] })).toEqual({
      open: 1,
      resolved: 0,
      needYou: 1,
    });
  });

  it('reads the same numbers once the entries load', () => {
    const comments = [BOT_THREAD, RESOLVED_THREAD];

    expect(hostThreadCountsOf({ comments, entries: LOADED })).toEqual(
      hostThreadCountsOf({ comments, entries: [] }),
    );
  });

  it('reads only the loaded entries, so a host thread outside the queue never adds one', () => {
    const outside: PrComment = { ...BOT_THREAD, id: 'e', threadId: 'thread-e' };

    expect(hostThreadCountsOf({ comments: [BOT_THREAD, outside], entries: LOADED })).toEqual({
      open: 1,
      resolved: 0,
      needYou: 1,
    });
  });

  it('counts a thread once, and nothing for its replies and for plain comments', () => {
    const reply: PrComment = { ...BOT_THREAD, id: 'c', inReplyToId: 'a' };
    const summary: PrComment = { ...BOT_THREAD, id: 'd', threadId: 'thread-d', source: 'issue' };

    expect(hostThreadCountsOf({ comments: [BOT_THREAD, reply, summary], entries: [] })).toEqual({
      open: 1,
      resolved: 0,
      needYou: 1,
    });
  });
});
