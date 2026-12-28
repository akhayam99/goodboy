// @vitest-environment node

import { afterEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type ProviderRunId,
  type ResolveThread,
  type SessionAttentionReason,
  type SessionId,
  type TurnState,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { useOpenQuestions } from '../context/components/QuestionsTab/useOpenQuestions';
import { aPlanRow, aView } from '../auto/testing/autoViewFixtures';
import { attentionPlace } from './attentionPlace';
import type { NotificationPlaceReason } from './notificationPlaceReason';

const SESSION_ID = brandId<SessionId>({ value: 'session-now' });
const EARLIER = brandId<AgentId>({ value: 'agent-earlier' });
const LATEST = brandId<AgentId>({ value: 'agent-latest' });
const AT = brandId<IsoDateTime>({ value: '2026-10-04T08:00:00.000Z' });
const LEDGER_MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });

type BlockedViewParams = {
  readonly rootAgentId: AgentId;
};

const blockedViewOf = ({ rootAgentId }: BlockedViewParams) => {
  const view = aView({ phase: 'waiting', artifacts: [aPlanRow()] });
  return { ...view, tree: { ...view.tree, sessionId: SESSION_ID, rootAgentId } };
};

const limitViewOf = ({ rootAgentId }: BlockedViewParams) => {
  const view = aView({ phase: 'waiting', capUsd: 1, spentUsd: 1 });
  return { ...view, tree: { ...view.tree, sessionId: SESSION_ID, rootAgentId } };
};

const failedViewOf = ({ rootAgentId }: BlockedViewParams) => {
  const view = aView({ phase: 'blocked' });
  return { ...view, tree: { ...view.tree, sessionId: SESSION_ID, rootAgentId } };
};

type AgentParams = Pick<Agent, 'id' | 'ordinal' | 'status'>;

const agent = ({ id, ordinal, status }: AgentParams): Agent => ({
  id,
  sessionId: SESSION_ID,
  ordinal,
  name: `Agent ${ordinal}`,
  kind: 'implementer',
  status,
  lastFinishedAt: AT,
});

const AGENTS: ReadonlyArray<Agent> = [
  agent({ id: EARLIER, ordinal: 1, status: 'failed' }),
  agent({ id: LATEST, ordinal: 2, status: 'failed' }),
];

const state = {
  sessions: [aSession({ id: SESSION_ID })],
  sessionPhaseRuns: { [SESSION_ID]: AGENTS },
  agentTurnState: {
    [EARLIER]: {
      kind: 'blocked',
      runId: brandId<ProviderRunId>({ value: 'run-earlier' }),
      blockedAt: AT,
    } satisfies TurnState,
    [LATEST]: {
      kind: 'blocked',
      runId: brandId<ProviderRunId>({ value: 'run-latest' }),
      blockedAt: AT,
    } satisfies TurnState,
  },
};

type DestinationParams = {
  readonly reason: SessionAttentionReason;
};

const destination = ({ reason }: DestinationParams) =>
  attentionPlace({ state, sessionId: SESSION_ID, reason });

afterEach(() => {
  useOpenQuestions.setState({ drafts: {} });
});

type WaitingParams = {
  readonly id: string;
  readonly originKind: ResolveThread['originKind'];
};

const waitingThread = ({ id, originKind }: WaitingParams): ResolveThread => ({
  id,
  sessionId: SESSION_ID,
  projectId: null,
  prNumber: null,
  threadId: id,
  originKind,
  diffCommentId: null,
  state: 'needs_answer',
  stage: 'asking',
  stateReason: null,
  revision: 1,
  generation: 1,
  reopenedFromThreadId: null,
  activeAttemptId: null,
  disposition: null,
  replyDraft: null,
  commitShas: null,
  fixupOfSha: null,
  replacesSha: null,
  question: null,
  replyPostedAt: null,
  replyId: null,
  githubResolved: null,
  closedAt: null,
  closedSource: null,
  createdAt: 1,
  updatedAt: 1,
});

describe('attentionPlace', () => {
  it('opens the reply that finished last, not the agent that was added last', () => {
    const finished = {
      ...state,
      sessionPhaseRuns: {
        [SESSION_ID]: [
          {
            ...agent({ id: EARLIER, ordinal: 1, status: 'completed' }),
            lastFinishedAt: brandId<IsoDateTime>({ value: '2026-10-04T09:00:00.000Z' }),
          },
          agent({ id: LATEST, ordinal: 2, status: 'completed' }),
        ],
      },
    };

    expect(
      attentionPlace({ state: finished, sessionId: SESSION_ID, reason: 'unread-reply' }),
    ).toMatchObject({ agentId: EARLIER });
  });

  it('opens the Overview for an open question, where Needs you lists it', () => {
    expect(destination({ reason: 'open-question' })).toMatchObject({
      at: 'session',
      view: { lens: null },
    });
  });

  it.each([
    ['ci-failed', 'checks'],
    ['changes-requested', 'pr'],
    ['pr-approved', 'pr'],
    ['fix-needs-you', 'comments'],
    ['fix-couldnt-fix', 'comments'],
  ] satisfies ReadonlyArray<readonly [SessionAttentionReason, string]>)(
    'opens the Branch on the tab that answers %s',
    (reason, tab) => {
      expect(destination({ reason })).toMatchObject({
        at: 'session',
        view: { lens: 'branch', target: { kind: 'branch', tab } },
      });
    },
  );

  it.each([
    ['ci-failed', 'checks'],
    ['push-failed', 'comments'],
    ['fix-needs-you', 'comments'],
    ['pr-approved', 'pr'],
    ['pr-opened', 'pr'],
    ['history-stopped', 'commits'],
  ] satisfies ReadonlyArray<readonly [NotificationPlaceReason, string]>)(
    'names the branch of a mount for %s',
    (reason, tab) => {
      const mounted = {
        ...state,
        sessionProjectMounts: {
          [SESSION_ID]: [
            {
              mountId: LEDGER_MOUNT,
              worktreePath: null,
              lastWorktreePath: '/work/ledger-core',
            },
          ],
        },
      };

      expect(
        attentionPlace({
          state: mounted,
          sessionId: SESSION_ID,
          reason,
          mountId: LEDGER_MOUNT,
        }),
      ).toMatchObject({
        at: 'session',
        view: { lens: 'branch', target: { kind: 'branch', mountPath: '/work/ledger-core', tab } },
      });
    },
  );

  it.each([
    ['note', 'files'],
    ['comment', 'comments'],
  ] as const)(
    'lands a fix notice about a %s on %s even when the other kind needs you too',
    (subject, tab) => {
      const mixed = {
        ...state,
        sessionResolveThreads: {
          [SESSION_ID]: [
            waitingThread({ id: 'thread-comment', originKind: 'review_comment' }),
            waitingThread({ id: 'thread-note', originKind: 'diff_comment' }),
          ],
        },
      };

      expect(
        attentionPlace({ state: mixed, sessionId: SESSION_ID, reason: 'fix-needs-you', subject }),
      ).toMatchObject({ view: { lens: 'branch', target: { kind: 'branch', tab } } });
    },
  );

  it('lands on the notes when the only comment waits on a request that is gone', () => {
    const stale = {
      ...state,
      sessionMounts: {
        [SESSION_ID]: [
          {
            id: LEDGER_MOUNT,
            sessionId: SESSION_ID,
            projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
            worktreePath: null,
            lastWorktreePath: '/work/ledger-core',
            branch: 'hl/split',
            baseBranch: 'main',
            parallelIndex: 0,
            mountName: 'ledger-core',
            repoSlug: null,
            repoRoot: '/work/ledger-core',
            isAttached: false,
            diskState: 'removed' as const,
            revision: 1,
            createdAt: AT,
            updatedAt: AT,
          },
        ],
      },
      mountPrLinks: {
        [LEDGER_MOUNT]: {
          id: 'link-split',
          mountId: LEDGER_MOUNT,
          provider: 'github' as const,
          host: 'github.com',
          repoSlug: 'harborline/ledger-core',
          prNumber: 63,
          headBranch: 'hl/split',
          baseBranch: 'main',
          url: 'https://example.test/pull/63',
          state: 'closed' as const,
          snapshot: null,
          mergedAt: null,
          lastObservedAt: AT,
          createdAt: AT,
          updatedAt: AT,
        },
      },
      sessionResolveThreads: {
        [SESSION_ID]: [
          {
            ...waitingThread({ id: 'thread-comment', originKind: 'review_comment' }),
            prNumber: 63,
          },
          waitingThread({ id: 'thread-note', originKind: 'diff_comment' }),
        ],
      },
    };

    expect(
      attentionPlace({ state: stale, sessionId: SESSION_ID, reason: 'fix-needs-you' }),
    ).toMatchObject({ view: { lens: 'branch', target: { kind: 'branch', tab: 'files' } } });
  });

  it('opens the branch of the live thread when a stale thread comes first', () => {
    const merged = brandId<MountId>({ value: 'mount-merged' });
    const live = brandId<MountId>({ value: 'mount-live' });
    const shipped = brandId<ProjectId>({ value: 'project-shipped' });
    const working = brandId<ProjectId>({ value: 'project-working' });
    const viewOf = ({
      id,
      projectId,
      path,
    }: {
      readonly id: MountId;
      readonly projectId: ProjectId;
      readonly path: string;
    }) => ({
      id,
      sessionId: SESSION_ID,
      projectId,
      worktreePath: path,
      lastWorktreePath: path,
      branch: `hl/${id}`,
      baseBranch: 'main',
      parallelIndex: 0,
      mountName: id,
      repoSlug: null,
      repoRoot: path,
      isAttached: true,
      diskState: 'present' as const,
      revision: 1,
      createdAt: AT,
      updatedAt: AT,
    });
    const linkOf = ({
      id,
      prNumber,
      linkState,
    }: {
      readonly id: MountId;
      readonly prNumber: number;
      readonly linkState: 'merged' | 'open';
    }) => ({
      id: `link-${id}`,
      mountId: id,
      provider: 'github' as const,
      host: 'github.com',
      repoSlug: 'harborline/ledger-core',
      prNumber,
      headBranch: `hl/${id}`,
      baseBranch: 'main',
      url: `https://example.test/pull/${prNumber}`,
      state: linkState,
      snapshot: null,
      mergedAt: null,
      lastObservedAt: AT,
      createdAt: AT,
      updatedAt: AT,
    });
    const views = [
      viewOf({ id: merged, projectId: shipped, path: '/work/merged' }),
      viewOf({ id: live, projectId: working, path: '/work/live' }),
    ];
    const mixed = {
      ...state,
      sessionMounts: { [SESSION_ID]: views },
      sessionProjectMounts: {
        [SESSION_ID]: views.map((view) => ({ ...view, mountId: view.id })),
      },
      mountPrLinks: {
        [merged]: linkOf({ id: merged, prNumber: 63, linkState: 'merged' }),
        [live]: linkOf({ id: live, prNumber: 7, linkState: 'open' }),
      },
      sessionResolveThreads: {
        [SESSION_ID]: [
          {
            ...waitingThread({ id: 'thread-merged', originKind: 'review_comment' }),
            projectId: shipped,
            prNumber: 63,
          },
          {
            ...waitingThread({ id: 'thread-live', originKind: 'review_comment' }),
            projectId: working,
            prNumber: 7,
          },
        ],
      },
    };

    expect(
      attentionPlace({ state: mixed, sessionId: SESSION_ID, reason: 'fix-needs-you' }),
    ).toMatchObject({ view: { target: { kind: 'branch', mountPath: '/work/live' } } });
  });

  it('opens the branch with no path when the mount is gone', () => {
    expect(
      attentionPlace({
        state,
        sessionId: SESSION_ID,
        reason: 'ci-failed',
        mountId: brandId<MountId>({ value: 'mount-removed' }),
      }),
    ).toMatchObject({
      view: { lens: 'branch', target: { kind: 'branch', mountPath: null, tab: 'checks' } },
    });
  });

  it.each([
    'agent-error',
    'unread-reply',
    'needs-approval',
  ] satisfies ReadonlyArray<SessionAttentionReason>)(
    'opens the latest actionable agent for %s',
    (reason) => {
      expect(destination({ reason })).toEqual({
        at: 'agent',
        sessionId: SESSION_ID,
        agentId: LATEST,
      });
    },
  );
});

describe('attentionPlace and Auto or Slack', () => {
  const root = {
    ...agent({ id: brandId<AgentId>({ value: 'agent-auto-root' }), ordinal: 0, status: 'running' }),
    kind: 'auto',
    name: 'Auto',
  } satisfies Agent;
  const autoState = {
    ...state,
    sessionPhaseRuns: { [SESSION_ID]: [...AGENTS, root] },
    autoTreeViews: { [SESSION_ID]: [blockedViewOf({ rootAgentId: root.id })] },
  };

  it('opens the Auto agent that waits for you', () => {
    expect(
      attentionPlace({ state: autoState, sessionId: SESSION_ID, reason: 'auto-needs-you' }),
    ).toEqual({ at: 'agent', sessionId: SESSION_ID, agentId: root.id });
  });

  it('opens the held Lead first when two Leads wait for you', () => {
    const held = {
      ...agent({
        id: brandId<AgentId>({ value: 'agent-auto-held' }),
        ordinal: 1,
        status: 'running',
      }),
      kind: 'auto',
      name: 'Auto',
    } satisfies Agent;
    const two = {
      ...state,
      sessionPhaseRuns: { [SESSION_ID]: [...AGENTS, root, held] },
      autoTreeViews: {
        [SESSION_ID]: [
          blockedViewOf({ rootAgentId: root.id }),
          {
            ...blockedViewOf({ rootAgentId: held.id }),
            hold: { reason: 'Not a bug', suggestion: null, suggestionId: null },
          },
        ],
      },
    };

    expect(attentionPlace({ state: two, sessionId: SESSION_ID, reason: 'auto-needs-you' })).toEqual(
      { at: 'agent', sessionId: SESSION_ID, agentId: held.id },
    );
  });

  it('opens the Auto agent that paused at its limit behind run-paused-at-limit', () => {
    const limited = {
      ...state,
      sessionPhaseRuns: { [SESSION_ID]: [...AGENTS, root] },
      autoTreeViews: { [SESSION_ID]: [limitViewOf({ rootAgentId: root.id })] },
    };

    expect(
      attentionPlace({ state: limited, sessionId: SESSION_ID, reason: 'run-paused-at-limit' }),
    ).toEqual({ at: 'agent', sessionId: SESSION_ID, agentId: root.id });
  });

  it('opens the Auto agent that stopped replying behind agent-error', () => {
    const failed = {
      ...state,
      sessionPhaseRuns: { [SESSION_ID]: [...AGENTS, root] },
      autoTreeViews: { [SESSION_ID]: [failedViewOf({ rootAgentId: root.id })] },
    };

    expect(attentionPlace({ state: failed, sessionId: SESSION_ID, reason: 'agent-error' })).toEqual(
      { at: 'agent', sessionId: SESSION_ID, agentId: root.id },
    );
  });

  it('opens the session when the Auto tree no longer waits', () => {
    expect(
      attentionPlace({ state, sessionId: SESSION_ID, reason: 'auto-needs-you' }),
    ).toMatchObject({ at: 'session', sessionId: SESSION_ID });
  });

  it('opens the latest agent, where the Slack draft card sits', () => {
    expect(attentionPlace({ state, sessionId: SESSION_ID, reason: 'slack-reply-waiting' })).toEqual(
      { at: 'agent', sessionId: SESSION_ID, agentId: LATEST },
    );
  });
});
