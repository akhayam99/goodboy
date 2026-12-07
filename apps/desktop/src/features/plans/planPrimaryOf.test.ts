import { describe, expect, it } from 'vitest';
import type { ArtifactComment, ArtifactId, IsoDateTime, SessionId } from '@goodboy/types';
import { aPlan } from '../../test/planFixtures';
import { planPrimaryOf } from './planPrimaryOf';

const AT = '2026-10-05T10:00:00.000Z' as IsoDateTime;

const aDraft = (id: string): ArtifactComment => ({
  id,
  sessionId: 'session-harborline' as SessionId,
  artifactId: 'plan-retries' as ArtifactId,
  revision: 1,
  anchor: { kind: 'quote', order: 0, text: 'backoff', blockText: 'Add backoff' },
  body: 'Cap the retries at three',
  status: 'draft',
  sentTurnId: null,
  createdAt: AT,
  updatedAt: AT,
});

const revising = { kind: 'revising', nextRevision: 2 } as const;

describe('planPrimaryOf', () => {
  it('runs an active plan', () => {
    expect(planPrimaryOf({ plan: aPlan(), drafts: [] })).toEqual({
      kind: 'run',
      label: 'Run plan',
      reason: null,
      isSecondary: false,
    });
  });

  it('disables the primary with its reason while the planner revises', () => {
    expect(planPrimaryOf({ plan: aPlan(), drafts: [], revising })).toEqual({
      kind: 'disabled',
      label: 'Run plan',
      reason: 'The planner is revising this plan',
      isSecondary: false,
    });
  });

  it('offers nothing for a plan that ran, was replaced or was deleted', () => {
    (['consumed', 'superseded'] as const).forEach((status) => {
      expect(planPrimaryOf({ plan: aPlan({ status }), drafts: [] }).kind).toBe('none');
    });
  });

  it('offers nothing while the plan is running or Auto holds it', () => {
    expect(planPrimaryOf({ plan: aPlan(), drafts: [], isRunning: true }).kind).toBe('none');
    expect(planPrimaryOf({ plan: aPlan(), drafts: [], isHeldByAuto: true }).kind).toBe('none');
  });

  it('keeps the kind and turns it secondary when comments are unsent', () => {
    expect(planPrimaryOf({ plan: aPlan(), drafts: [aDraft('c-1'), aDraft('c-2')] })).toEqual({
      kind: 'run',
      label: 'Run plan',
      reason: null,
      isSecondary: true,
    });
  });

  it('has nothing to demote when there is no primary', () => {
    expect(planPrimaryOf({ plan: aPlan({ status: 'consumed' }), drafts: [aDraft('c-1')] })).toEqual(
      { kind: 'none', label: null, reason: null, isSecondary: false },
    );
  });

  it('turns Run plan off with the question reason while the planner has an open question', () => {
    expect(planPrimaryOf({ plan: aPlan(), drafts: [], plannerQuestionCount: 2 })).toEqual({
      kind: 'disabled',
      label: 'Run plan',
      reason: 'The planner asked a question. Answer it first.',
      isSecondary: false,
    });
  });

  it('keeps the revising reason when the planner both revises and asks', () => {
    expect(
      planPrimaryOf({ plan: aPlan(), drafts: [], revising, plannerQuestionCount: 1 }).reason,
    ).toBe('The planner is revising this plan');
  });
});
