import { describe, expect, it } from 'vitest';
import type {
  ChatSessionLink,
  IsoDateTime,
  Session,
  SessionId,
  SessionStageInfo,
} from '@goodboy/types';

import { aSession } from '@goodboy/types/testing';
import { chatSessionEntries } from './chatSessionEntries';

const AT = '2026-09-28T10:00:00.000Z' as IsoDateTime;

const sessionOf = (id: string, extra: Partial<Session> = {}): Session =>
  aSession({ id: id as SessionId, goal: id, createdAt: AT, updatedAt: AT, ...extra });

const linkOf = (id: string, sessionId: string): ChatSessionLink =>
  ({
    id,
    chatId: 'chat',
    sessionId,
    messageId: null,
    kind: 'new',
    createdAt: AT,
  }) as ChatSessionLink;

const REVIEW: SessionStageInfo = {
  stage: 'review',
  reason: '',
  addsFact: true,
  attention: null,
  prState: 'open',
};

describe('chatSessionEntries', () => {
  it('keeps links in order, tags each with its state and drops deleted or missing sessions', () => {
    const entries = chatSessionEntries({
      links: [linkOf('a', 's1'), linkOf('b', 's2'), linkOf('c', 's3')],
      sessions: [sessionOf('s1'), sessionOf('s2', { deletedAt: AT })],
      infos: { s1: REVIEW },
    });

    expect(entries.map((entry) => [entry.link.id, entry.info])).toEqual([['a', REVIEW]]);
  });
});
