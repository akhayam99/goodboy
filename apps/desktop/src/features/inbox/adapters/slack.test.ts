// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type SessionId } from '@goodboy/types';
import type { SlackChannel, SlackMessage } from '../../integrations/slack/client';
import type { SlackThreadGroup } from '../../integrations/slack/SlackStudio/useSlackThreads';
import { adaptSlackThreads } from './slack';

const channel = (overrides: Partial<SlackChannel> = {}): SlackChannel => ({
  id: 'C1',
  name: 'eng-alerts',
  isMember: true,
  kind: 'public',
  topic: null,
  memberCount: 5,
  ...overrides,
});

const head = (overrides: Partial<SlackMessage> = {}): SlackMessage => ({
  ts: '1723456789.000100',
  threadTs: '1723456789.000100',
  userId: 'U1',
  botId: null,
  text: 'the billing webhook is failing',
  subtype: null,
  replyCount: 3,
  replyUserCount: 2,
  postedAt: '2026-08-01T09:00:00Z' as IsoDateTime,
  latestReplyAt: '2026-08-01T10:00:00Z' as IsoDateTime,
  latestReplyTs: null,
  lastRead: null,
  reactions: [],
  ...overrides,
});

describe('adaptSlackThreads', () => {
  it('maps a thread row into a normalized inbox record', () => {
    const sessionId = 'session-1' as SessionId;
    const repliedAt = brandId<IsoDateTime>({ value: new Date(2026, 7, 1, 10, 0).toISOString() });
    const groups: ReadonlyArray<SlackThreadGroup> = [
      {
        key: 'C1',
        label: '#eng-alerts',
        rows: [{ channel: channel(), head: head({ latestReplyAt: repliedAt }), sessionId }],
      },
    ];

    const [record] = adaptSlackThreads({ groups, now: new Date(2026, 7, 1, 12, 0) });

    expect(record).toEqual({
      key: 'slack:thread:C1:1723456789.000100',
      provider: 'slack',
      kind: 'thread',
      identifier: '#eng-alerts',
      title: 'the billing webhook is failing',
      state: 'active',
      stateLabel: 'Active',
      updatedAt: repliedAt,
      url: '',
      context: '3 replies',
      payload: {
        provider: 'slack',
        kind: 'thread',
        channel: channel(),
        head: head({ latestReplyAt: repliedAt }),
        sessionId,
      },
    });
  });

  it('falls back to the ts and posted time when there is no thread reply yet', () => {
    const groups: ReadonlyArray<SlackThreadGroup> = [
      {
        key: 'C1',
        label: '#eng-alerts',
        rows: [
          {
            channel: channel(),
            head: head({ threadTs: null, latestReplyAt: null }),
            sessionId: null,
          },
        ],
      },
    ];

    const [record] = adaptSlackThreads({ groups, now: new Date('2026-08-01T12:00:00Z') });

    expect(record?.key).toBe('slack:thread:C1:1723456789.000100');
    expect(record?.updatedAt).toBe('2026-08-01T09:00:00Z');
  });

  it('calls a thread active only when its last reply landed today', () => {
    const groups: ReadonlyArray<SlackThreadGroup> = [
      {
        key: 'C1',
        label: '#eng-alerts',
        rows: [{ channel: channel(), head: head(), sessionId: null }],
      },
    ];

    const [stale] = adaptSlackThreads({ groups, now: new Date('2026-08-04T12:00:00Z') });

    expect(stale?.state).toBe('open');
    expect(stale?.stateLabel).toBe('Open');
  });
});
