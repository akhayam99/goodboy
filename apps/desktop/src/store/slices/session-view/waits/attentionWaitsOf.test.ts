// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IntegrationDraft,
  type IsoDateTime,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { AUTO_BLOCK_TEXT } from '@goodboy/core/auto';
import { aSession, aWorkflowRun, anAgent } from '@goodboy/types/testing';
import {
  FIXTURE_NOW,
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  aDelegation,
  aPlanRow,
  aView,
} from '../../../../features/auto/testing/autoViewFixtures';
import { attentionWaitsOf } from './attentionWaitsOf';
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const AT = brandId<IsoDateTime>({ value: '2026-10-07T09:00:00.000Z' });

const SESSION_ID = FIXTURE_SESSION;

const ROOT = anAgent({ id: FIXTURE_ROOT, sessionId: SESSION_ID, kind: 'auto', name: 'Auto' });

const CHILD = anAgent({
  id: brandId<AgentId>({ value: 'agent-scout' }),
  sessionId: SESSION_ID,
  parentAgentId: FIXTURE_ROOT,
});

type Over = Partial<Parameters<typeof attentionWaitsOf>[0]['state']>;

const waitsOf = ({
  state = {},
  workflowRuns = [],
}: {
  readonly state?: Over;
  readonly workflowRuns?: ReadonlyArray<ReturnType<typeof aWorkflowRun>>;
}) =>
  attentionWaitsOf({
    state: {
      sessionPhaseRuns: {},
      agentTurnState: {},
      ...state,
    },
    session: aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, workflowRuns }),
  });

describe('attentionWaitsOf and Auto', () => {
  const stateOf = ({
    views,
    agents,
  }: {
    readonly views: ReadonlyArray<ReturnType<typeof aView>>;
    readonly agents: ReadonlyArray<typeof ROOT>;
  }): Over => ({
    sessionPhaseRuns: { [SESSION_ID]: agents },
    autoTreeViews: { [SESSION_ID]: views },
  });

  it('raises an Auto tree that stopped replying as a failure, not as Needs you', () => {
    const waits = waitsOf({
      state: stateOf({ views: [aView({ phase: 'blocked' })], agents: [ROOT] }),
    });

    expect(waits.hasAutoFailed).toBe(true);
    expect(waits.hasAutoNeedsYou).toBe(false);
    expect(waits.hasLimitPausedRun).toBe(false);
  });

  it('rests a blocked Lead once a later delegation for the same role completed, and keeps it otherwise', () => {
    const blocked = aDelegation({
      key: 'fixer',
      role: 'implementer',
      state: 'settled',
      outcome: 'blocked',
      settledAt: FIXTURE_NOW + 1,
    });
    const retry = {
      ...aDelegation({
        key: 'fixer-2',
        role: 'implementer',
        state: 'settled',
        outcome: 'completed',
        settledAt: FIXTURE_NOW + 20,
      }),
      createdAt: FIXTURE_NOW + 10,
    };
    const waitsWith = (delegations: ReadonlyArray<typeof blocked>) =>
      waitsOf({
        state: stateOf({ views: [aView({ phase: 'blocked', delegations })], agents: [ROOT] }),
      });

    expect(waitsWith([blocked]).hasAutoFailed).toBe(true);
    expect(waitsWith([blocked, retry]).hasAutoFailed).toBe(false);
    expect(waitsWith([blocked, retry]).hasAutoNeedsYou).toBe(false);
  });

  it('raises an Auto tree at its limit as a paused run, never as a failure', () => {
    const spent = waitsOf({
      state: stateOf({
        views: [aView({ phase: 'waiting', capUsd: 1, spentUsd: 1 })],
        agents: [ROOT],
      }),
    });
    const blocked = aView({ phase: 'blocked' });
    const capped = waitsOf({
      state: stateOf({
        views: [
          {
            ...blocked,
            tree: { ...blocked.tree, blockedReason: AUTO_BLOCK_TEXT.budget },
          },
        ],
        agents: [ROOT],
      }),
    });

    for (const waits of [spent, capped]) {
      expect(waits.hasLimitPausedRun).toBe(true);
      expect(waits.hasAutoFailed).toBe(false);
      expect(waits.hasAutoNeedsYou).toBe(false);
    }
  });

  it('raises an Auto tree whose plan waits for approval', () => {
    const view = aView({ phase: 'waiting', artifacts: [aPlanRow({ title: 'Retry plan' })] });

    expect(waitsOf({ state: stateOf({ views: [view], agents: [ROOT] }) }).hasAutoNeedsYou).toBe(
      true,
    );
  });

  it('raises nothing for an Auto tree that works, is done or was stopped', () => {
    for (const phase of ['waiting', 'answering', 'finished', 'stopped'] as const) {
      expect(
        waitsOf({ state: stateOf({ views: [aView({ phase })], agents: [ROOT] }) }).hasAutoNeedsYou,
        phase,
      ).toBe(false);
    }
  });

  it('raises nothing for a tree whose agent is gone, though its row stays open in the database', () => {
    expect(
      waitsOf({ state: stateOf({ views: [aView({ phase: 'blocked' })], agents: [] }) })
        .hasAutoNeedsYou,
    ).toBe(false);
    expect(
      waitsOf({
        state: stateOf({
          views: [aView({ phase: 'waiting', artifacts: [aPlanRow()] })],
          agents: [],
        }),
      }).hasAutoNeedsYou,
    ).toBe(false);
  });

  describe('a child that timed out', () => {
    const failed = () =>
      aView({
        phase: 'waiting',
        delegations: [
          aDelegation({ key: 'scout', role: 'scout', state: 'settled', outcome: 'timed_out' }),
        ],
      });

    it('raises the tree as stuck while the child agent is in the session', () => {
      expect(
        waitsOf({ state: stateOf({ views: [failed()], agents: [ROOT, CHILD] }) }).hasAutoNeedsYou,
      ).toBe(true);
    });

    it('does not call the tree stuck once the child agent is gone', () => {
      expect(
        waitsOf({ state: stateOf({ views: [failed()], agents: [ROOT] }) }).hasAutoNeedsYou,
      ).toBe(false);
    });
  });
});

describe('attentionWaitsOf and Slack', () => {
  const draft = (status: IntegrationDraft['status']): IntegrationDraft => ({
    id: brandId<IntegrationDraft['id']>({ value: 'draft-1' }),
    workspaceId: WORKSPACE_ID,
    sessionId: SESSION_ID,
    provider: 'slack',
    verb: 'reply',
    target: {},
    body: 'On it.',
    status,
    createdAt: AT,
    updatedAt: AT,
    decidedAt: null,
  });

  it('raises a reply that waits under Ask first', () => {
    expect(
      waitsOf({ state: { sessionSlackDrafts: { [SESSION_ID]: [draft('pending')] } } })
        .hasSlackReplyWaiting,
    ).toBe(true);
  });

  it('drops it once the reply is sent or discarded', () => {
    for (const status of ['sent', 'discarded'] as const) {
      expect(
        waitsOf({ state: { sessionSlackDrafts: { [SESSION_ID]: [draft(status)] } } })
          .hasSlackReplyWaiting,
        status,
      ).toBe(false);
    }
  });

  it('keeps another session draft out of this one', () => {
    const other = brandId<SessionId>({ value: 'session-elsewhere' });

    expect(
      waitsOf({ state: { sessionSlackDrafts: { [other]: [draft('pending')] } } })
        .hasSlackReplyWaiting,
    ).toBe(false);
  });
});
