// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PullRequestComment } from '@goodboy/core/review-source';
import { newCommentIdsOf } from './newCommentIdsOf';

type CommentParams = {
  readonly id: string;
  readonly login: string;
  readonly at: string;
};

const commentOf = ({ id, login, at }: CommentParams): PullRequestComment => ({
  id,
  replyTo: id,
  author: { login, name: null, avatarUrl: null },
  body: 'Hello',
  createdAt: at,
  url: null,
});

const COMMENTS = [
  commentOf({ id: 'old', login: 'dana-r', at: '2026-09-28T09:00:00Z' }),
  commentOf({ id: 'new', login: 'dana-r', at: '2026-09-28T11:00:00Z' }),
  commentOf({ id: 'own', login: 'Nadia-P', at: '2026-09-28T12:00:00Z' }),
];

describe('newCommentIdsOf', () => {
  it('names what others wrote since the last visit', () => {
    const readAt = Date.parse('2026-09-28T10:00:00Z');

    expect(newCommentIdsOf({ comments: COMMENTS, readAt, viewer: 'nadia-p' })).toEqual(['new']);
  });

  it('marks nothing on a first visit', () => {
    expect(newCommentIdsOf({ comments: COMMENTS, readAt: null, viewer: 'nadia-p' })).toEqual([]);
  });
});
