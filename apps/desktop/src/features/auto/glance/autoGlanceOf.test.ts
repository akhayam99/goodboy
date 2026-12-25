// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AUTO_BLOCK_TEXT } from '@goodboy/core/auto';
import type { AutoPhase } from '@goodboy/db';
import { aDelegation, anArtifactRow, aPlanRow, aView } from '../testing/autoViewFixtures';
import { traceHeadOf } from '../chat/trace/traceHeadOf';
import { traceSegmentsOf } from '../chat/trace/traceSegmentsOf';
import { aLeadPlanRow, aStep } from '../testing/traceFixtures';
import { autoGlanceOf } from './autoGlanceOf';

const glanceOf = (phase: AutoPhase) =>
  autoGlanceOf({ view: aView({ phase }), rootTurn: null, isEnded: false, isAgentAsking: false });

describe('autoGlanceOf', () => {
  it('says what a Lead at rest waits for when an ask is open', () => {
    const glance = autoGlanceOf({
      view: aView({
        phase: 'done',
        delegations: [aDelegation({ key: 'scout', role: 'scout', state: 'awaiting_confirm' })],
      }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({ state: 'waiting', sentence: 'The Lead asks' });
  });

  it('keeps Write to continue for a Lead at rest with nothing open', () => {
    expect(glanceOf('done')).toMatchObject({ state: 'done', sentence: 'Write to continue' });
  });

  it('asks for you while a plan waits', () => {
    const glance = autoGlanceOf({
      view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({
      state: 'waiting',
      word: 'Needs approval',
      tone: 'warning',
      sentence: 'Plan v1 needs approval',
      isLive: false,
    });
  });

  it('names the plan that waits when a newer plan was used', () => {
    const used = {
      ...anArtifactRow({ id: 'artifact-plan-3', kind: 'plan', title: 'Third', revision: 1 }),
      status: 'consumed',
    } as const;
    const waiting = anArtifactRow({ id: 'artifact-plan-2', kind: 'plan', title: 'B', revision: 2 });
    const glance = autoGlanceOf({
      view: aView({ phase: 'waiting', artifacts: [used, waiting] }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance.sentence).toBe('Plan v2 needs approval');
  });

  it('says Running while the Planner revises the plan', () => {
    const glance = autoGlanceOf({
      view: aView({
        phase: 'waiting',
        artifacts: [aPlanRow({ approvalState: 'revising', openRevise: 'delegation-revise' })],
      }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({
      state: 'running',
      word: 'Running',
      sentence: 'The Planner is writing plan v2',
      isLive: true,
    });
  });

  it('names the roles it waits for while it works', () => {
    const glance = autoGlanceOf({
      view: aView({
        phase: 'waiting',
        delegations: [
          aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
          aDelegation({ key: 'test', role: 'tester', state: 'accepted' }),
        ],
      }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({
      state: 'running',
      sentence: 'Implementer running, Tester queued',
      isLive: true,
    });
  });

  it('says Needs you when an agent waits on you, never that it is queued', () => {
    const glance = autoGlanceOf({
      view: aView({
        phase: 'waiting',
        delegations: [
          aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
          aDelegation({ key: 'review', role: 'reviewer', state: 'paused' }),
          aDelegation({ key: 'test', role: 'tester', state: 'accepted' }),
        ],
      }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({
      state: 'waiting',
      word: 'Needs you',
      sentence: 'Reviewer needs you, Implementer running, Tester queued',
    });
  });

  it('says Failed when Auto stopped replying, never Stuck or Blocked', () => {
    expect(glanceOf('blocked')).toMatchObject({
      state: 'failed',
      word: 'Failed',
      tone: 'danger',
      sentence: "The Lead couldn't reply",
    });
  });

  it('keeps the reason Auto gave as the sentence under Failed', () => {
    const view = aView({ phase: 'blocked' });
    const glance = autoGlanceOf({
      view: {
        ...view,
        tree: { ...view.tree, blockedReason: 'Auto stopped answering before it replied.' },
      },
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({
      word: 'Failed',
      sentence: 'Auto stopped answering before it replied.',
    });
  });

  it('says Stopping for the moment after Stop and Stopped once it ends', () => {
    expect(glanceOf('stopping')).toMatchObject({
      state: 'stopping',
      word: 'Stopping',
      sentence: '',
    });
  });

  it('says Paused, with the reason, for a tree blocked by the budget', () => {
    const view = aView({ phase: 'blocked' });
    const blockedReason = AUTO_BLOCK_TEXT.budget;
    const glance = autoGlanceOf({
      view: { ...view, tree: { ...view.tree, blockedReason } },
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({
      state: 'paused',
      word: 'Paused',
      tone: 'warning',
      sentence: blockedReason,
    });
  });

  it('says Paused when the limit is spent', () => {
    const glance = autoGlanceOf({
      view: aView({ phase: 'waiting', capUsd: 10, spentUsd: 10 }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance).toMatchObject({ state: 'paused', word: 'Paused', sentence: 'At the limit' });
  });

  it('says Stopped, Done and Idle for the resting phases', () => {
    expect(glanceOf('stopped')).toMatchObject({
      state: 'stopped',
      sentence: 'Stopped by you. What they wrote is kept.',
    });
    expect(glanceOf('finished')).toMatchObject({ state: 'done', word: 'Done' });
    expect(glanceOf('done')).toMatchObject({ state: 'done', word: 'Done' });
  });

  it('counts settled steps when done', () => {
    const glance = autoGlanceOf({
      view: aView({
        phase: 'finished',
        delegations: [
          aDelegation({ key: 'a', role: 'planner', state: 'settled', outcome: 'completed' }),
          aDelegation({ key: 'b', role: 'implementer', state: 'settled', outcome: 'completed' }),
        ],
      }),
      rootTurn: null,
      isEnded: false,
      isAgentAsking: false,
    });

    expect(glance.sentence).toBe('2 of 2 steps');
  });

  it('counts the same steps as the head of the plan in the chat', () => {
    const view = aView({
      phase: 'finished',
      artifacts: [
        aLeadPlanRow({
          revision: 1,
          steps: [
            { id: '1', title: 'Find why answers are lost' },
            { id: '2', title: 'Fix the API' },
            { id: '3', title: 'Fix the client' },
          ],
        }),
      ],
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        aStep({ key: 'b', step: '2', at: 2_000, planRevision: 1 }),
      ],
    });
    const plan = traceSegmentsOf({ view }).find((segment) => segment.model.isPlan);
    if (plan === undefined) {
      throw new Error('no plan trace');
    }

    const head = traceHeadOf({ trace: plan.model, isPlanStarted: true });
    const glance = autoGlanceOf({ view, rootTurn: null, isEnded: false, isAgentAsking: false });

    expect(glance.sentence).toBe('2 of 3 steps');
    expect(head.counts).toBe('2 of 3 done');
  });
});
