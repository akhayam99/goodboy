import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import type { PushFixState } from './pushFixStateOf';
import { pushFixPlaceOf } from './pushFixPlaceOf';

const REBASE = brandId<AgentId>({ value: 'agent-rebase-fixer' });
const OTHER = brandId<AgentId>({ value: 'agent-other-fixer' });

const working = (agentId: AgentId): PushFixState => ({ kind: 'working', agentId });
const FAILED: PushFixState = { kind: 'failed', agentId: OTHER, step: 'agent', reason: null };
const PUSHED: PushFixState = { kind: 'pushed', agentId: OTHER, isClaimed: true, followUp: null };

const QUIET = { rebaseFixerId: null, hasHeaderFailure: false, hasReviewFailure: false };

describe('pushFixPlaceOf', () => {
  it('has no place for no fix', () => {
    expect(pushFixPlaceOf({ ...QUIET, fix: { kind: 'none' }, hasHeaderFailure: true })).toBe(
      'none',
    );
  });

  it('lets the rebase notice win for its own agent only', () => {
    const page = { rebaseFixerId: REBASE, hasHeaderFailure: true, hasReviewFailure: true };

    expect(pushFixPlaceOf({ ...page, fix: working(REBASE) })).toBe('rebase');
    expect(pushFixPlaceOf({ ...page, fix: working(OTHER) })).toBe('header');
  });

  it('puts the fix in one failure card, the header first', () => {
    expect(
      pushFixPlaceOf({ ...QUIET, fix: FAILED, hasHeaderFailure: true, hasReviewFailure: true }),
    ).toBe('header');
    expect(pushFixPlaceOf({ ...QUIET, fix: FAILED, hasReviewFailure: true })).toBe('review');
  });

  it('gives it a line of its own when no card tells it, and once it is pushed', () => {
    expect(pushFixPlaceOf({ ...QUIET, fix: working(OTHER) })).toBe('line');
    expect(pushFixPlaceOf({ ...QUIET, fix: PUSHED, hasReviewFailure: true })).toBe('line');
  });
});
