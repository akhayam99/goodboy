// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PullRequestComment } from '@goodboy/core/review-source';
import type { ActivityItem } from '../../../../../shared/components/PullRequestActivity/activityItem';
import { conversationItemsOf } from './conversationItemsOf';

type CommentParams = {
  readonly id: string;
  readonly at: string;
  readonly login?: string;
};

const commentOf = ({ id, at, login = 'dana-r' }: CommentParams): PullRequestComment => ({
  id,
  replyTo: id,
  author: { login, name: null, avatarUrl: null },
  body: `Comment ${id}`,
  createdAt: at,
  url: null,
});

const OPENED: ActivityItem = {
  kind: 'opened',
  key: 'opened',
  at: '2026-09-20T09:00:00Z',
  who: 'nadia-p',
  isDraft: false,
};

type PushParams = {
  readonly key: string;
  readonly at: string;
};

const pushOf = ({ key, at }: PushParams): ActivityItem => ({
  kind: 'push',
  key,
  at,
  who: key,
  count: 2,
  pushes: 1,
  sha: 'c9a2f5e',
});

const CHECKS: ActivityItem = {
  kind: 'checks',
  key: 'checks',
  at: '2026-09-23T09:00:00Z',
  text: '7 checks passed',
  isRunning: false,
  isFailing: false,
  isSkipped: false,
};

const NONE: ReadonlySet<string> = new Set();

describe('conversationItemsOf', () => {
  it('puts every comment in the timeline, oldest first, by the time of the host', () => {
    const items = conversationItemsOf({
      activity: [OPENED, CHECKS],
      comments: [
        commentOf({ id: 'late', at: '2026-09-24T09:00:00+00:00' }),
        commentOf({ id: 'early', at: '2026-09-21T09:00:00.000Z' }),
      ],
      sentIds: new Set(['late']),
    });

    expect(items.map((item) => item.key)).toEqual([
      'opened',
      'comment:early',
      'checks',
      'comment:late',
    ]);
    expect(items.at(-1)).toMatchObject({ kind: 'comment', isSent: true });
  });

  it('folds pushes and checks between two comments into one line', () => {
    const items = conversationItemsOf({
      activity: [
        OPENED,
        pushOf({ key: 'nadia-p', at: '2026-09-21T10:00:00Z' }),
        pushOf({ key: 'omar-t', at: '2026-09-21T11:00:00Z' }),
        CHECKS,
      ],
      comments: [commentOf({ id: '1', at: '2026-09-22T09:00:00Z' })],
      sentIds: NONE,
    });

    expect(items.map((item) => (item.kind === 'events' ? item.events.length : 'comment'))).toEqual([
      1,
      2,
      'comment',
      1,
    ]);
  });

  it('keeps one row for each bot, whatever it wrote', () => {
    const items = conversationItemsOf({
      activity: [OPENED],
      comments: [
        commentOf({ id: '1', at: '2026-09-21T09:00:00Z', login: 'size-watch[bot]' }),
        commentOf({ id: '2', at: '2026-09-22T09:00:00Z', login: 'size-watch[bot]' }),
      ],
      sentIds: NONE,
    });

    expect(items).toHaveLength(2);
    expect(items[1]).toMatchObject({
      kind: 'events',
      events: [{ kind: 'bot', count: 2, notes: ['Comment 1', 'Comment 2'] }],
    });
  });
});
