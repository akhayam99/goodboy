// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type SessionAttentionReason, type SessionId } from '@goodboy/types';
import { heldOrderOf } from './heldOrderOf';
import { waitingOf, type WaitingItem } from './waitingOf';

type ItemParams = {
  readonly id: string;
  readonly reason: SessionAttentionReason;
  readonly since: number | null;
};

const itemOf = ({ id, reason, since }: ItemParams): WaitingItem => ({
  sessionId: brandId<SessionId>({ value: id }),
  reason,
  since,
  headline: id,
  title: id,
  questionId: null,
});

describe('waitingOf', () => {
  it('puts what holds an agent first, then what failed, the plan, the reviews and the merges', () => {
    const items = [
      itemOf({ id: 'merge', reason: 'pr-approved', since: 1 }),
      itemOf({ id: 'changes', reason: 'changes-requested', since: 2 }),
      itemOf({ id: 'plan', reason: 'plan-approval', since: 3 }),
      itemOf({ id: 'failed', reason: 'agent-error', since: 4 }),
      itemOf({ id: 'permission', reason: 'needs-approval', since: 6 }),
      itemOf({ id: 'question', reason: 'open-question', since: 5 }),
      itemOf({ id: 'unknown', reason: 'open-question', since: null }),
    ];

    expect(waitingOf({ items }).map((item) => item.headline)).toEqual([
      'question',
      'permission',
      'unknown',
      'failed',
      'plan',
      'changes',
      'merge',
    ]);
  });
});

describe('heldOrderOf', () => {
  it('lets a new thing join the end, never push the one you read', () => {
    expect(heldOrderOf({ held: ['b', 'c'], ids: ['a', 'b', 'c'] })).toEqual(['b', 'c', 'a']);
  });

  it('moves the next one up when the first leaves', () => {
    expect(heldOrderOf({ held: ['b', 'c', 'a'], ids: ['a', 'c'] })).toEqual(['c', 'a']);
  });
});
