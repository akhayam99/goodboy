// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { failureStandingOf } from '@goodboy/core/attention';
import { anAgent } from '@goodboy/types/testing';
import {
  brandId,
  type Agent,
  type AgentId,
  type MountId,
  type MountPullRequestLink,
  type ResolveThread,
  type Session,
  type SessionMountView,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import {
  at,
  paymentsApi,
  seedColumn,
  sessionOf,
} from '../../../features/workspace/testing/sessionColumn';
import { FIXTURE_SESSION } from '../../../features/auto/testing/autoViewFixtures';
import { boardInputsOf } from '../../../features/session/central/board/boardInputsOf';
import { attentionCountOf } from './attentionCountOf';
import { sessionSettleOf } from './settle/sessionSettleOf';
import { stageInfoOf } from './stageInfoOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const DATE = at('2026-10-07T09:00:00.000Z');
const FAILED_AT = at('2026-10-08T09:00:00.000Z');
const MERGED_AT = at('2026-10-09T09:00:00.000Z');
const SHIPPED_A = brandId<MountId>({ value: 'mount-shipped-a' });
const SHIPPED_B = brandId<MountId>({ value: 'mount-shipped-b' });
const REMOVED_C = brandId<MountId>({ value: 'mount-removed-c' });
const REMOVED_D = brandId<MountId>({ value: 'mount-removed-d' });

const session = (): Session => ({
  ...sessionOf({ goal: 'Harborline appointment card' }),
  id: FIXTURE_SESSION,
});

type ViewParams = {
  readonly id: MountId;
  readonly isAttached: boolean;
};

const viewOf = ({ id, isAttached }: ViewParams): SessionMountView => ({
  id,
  sessionId: FIXTURE_SESSION,
  projectId: paymentsApi.id,
  worktreePath: isAttached ? `/tmp/payments-api/${id}` : null,
  lastWorktreePath: `/tmp/payments-api/${id}`,
  branch: `harborline/${id}`,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'payments-api',
  repoSlug: null,
  repoRoot: '/tmp/payments-api',
  isAttached,
  diskState: isAttached ? 'present' : 'removed',
  revision: 1,
  createdAt: DATE,
  updatedAt: DATE,
});

type LinkParams = {
  readonly mountId: MountId;
  readonly prNumber: number;
  readonly state: MountPullRequestLink['state'];
};

const linkOf = ({ mountId, prNumber, state }: LinkParams): MountPullRequestLink => ({
  id: `link-${mountId}`,
  mountId,
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/payments-api',
  prNumber,
  headBranch: `harborline/${mountId}`,
  baseBranch: 'main',
  url: `https://example.test/pull/${prNumber}`,
  state,
  snapshot: null,
  mergedAt: state === 'merged' ? MERGED_AT : null,
  lastObservedAt: DATE,
  createdAt: DATE,
  updatedAt: DATE,
});

type ThreadParams = {
  readonly id: string;
  readonly prNumber: number | null;
  readonly state: ResolveThread['state'];
  readonly originKind?: ResolveThread['originKind'];
};

const threadOf = ({
  id,
  prNumber,
  state,
  originKind = 'review_comment',
}: ThreadParams): ResolveThread => ({
  id,
  sessionId: FIXTURE_SESSION,
  projectId: paymentsApi.id,
  prNumber,
  threadId: id,
  originKind,
  diffCommentId: null,
  state,
  stage: state === 'failed' ? 'failed' : 'new',
  stateReason: null,
  revision: 1,
  generation: 0,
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

const failedThreads = ({ prNumber }: { readonly prNumber: number }): ReadonlyArray<ResolveThread> =>
  Array.from({ length: 19 }, (_, index) =>
    threadOf({ id: `thread-${prNumber}-${index}`, prNumber, state: 'failed' }),
  );

const endedAgents = (): ReadonlyArray<Agent> => [
  anAgent({
    id: brandId<AgentId>({ value: 'agent-fix-run' }),
    sessionId: FIXTURE_SESSION,
    ordinal: 1,
    name: 'Fix comments',
    kind: 'resolver',
    status: 'failed',
    completedAt: FAILED_AT,
  }),
  anAgent({
    id: brandId<AgentId>({ value: 'agent-planner' }),
    sessionId: FIXTURE_SESSION,
    ordinal: 2,
    name: 'Planner',
    status: 'failed',
    completedAt: FAILED_AT,
  }),
  anAgent({
    id: brandId<AgentId>({ value: 'agent-stopped' }),
    sessionId: FIXTURE_SESSION,
    ordinal: 3,
    name: 'Builder',
    status: 'stopped',
    completedAt: FAILED_AT,
  }),
];

type SeedParams = {
  readonly threads: ReadonlyArray<ResolveThread>;
  readonly detachedState?: MountPullRequestLink['state'];
  readonly isDetachedAttached?: boolean;
};

const seed = ({
  threads,
  detachedState = 'closed',
  isDetachedAttached = false,
}: SeedParams): Session => {
  const seeded = session();
  seedColumn({ store: useAppStore, sessions: [seeded], currentSessionId: seeded.id });
  useAppStore.setState({
    sessionMounts: {
      [seeded.id]: [
        viewOf({ id: SHIPPED_A, isAttached: true }),
        viewOf({ id: SHIPPED_B, isAttached: true }),
        viewOf({ id: REMOVED_C, isAttached: isDetachedAttached }),
        viewOf({ id: REMOVED_D, isAttached: false }),
      ],
    },
    sessionProjectMounts: {},
    sessionBranches: {},
    sessionGithub: {},
    mountGithub: {},
    mountRequests: {},
    mountPrLinks: {
      [SHIPPED_A]: linkOf({ mountId: SHIPPED_A, prNumber: 92, state: 'merged' }),
      [SHIPPED_B]: linkOf({ mountId: SHIPPED_B, prNumber: 18, state: 'merged' }),
      [REMOVED_C]: linkOf({ mountId: REMOVED_C, prNumber: 63, state: detachedState }),
      [REMOVED_D]: linkOf({ mountId: REMOVED_D, prNumber: 17, state: 'closed' }),
    },
    sessionResolveThreads: { [seeded.id]: threads },
    sessionPhaseRuns: { [seeded.id]: endedAgents() },
  });
  return seeded;
};

const infoOf = (target: Session) => stageInfoOf(useAppStore.getState(), target);

const STALE_THREADS: ReadonlyArray<ResolveThread> = [
  ...failedThreads({ prNumber: 63 }),
  ...Array.from({ length: 5 }, (_, index) =>
    threadOf({ id: `thread-17-${index}`, prNumber: 17, state: 'needs_answer' }),
  ),
];

describe('a session whose only requests are closed or merged', () => {
  it('reads done and settled with no attention and nothing counted', () => {
    const seeded = seed({ threads: STALE_THREADS });
    const info = infoOf(seeded);

    expect(info.stage).toBe('done');
    expect(info.attention).toBeNull();
    expect(sessionSettleOf({ state: useAppStore.getState(), sessionId: seeded.id }).isSettled).toBe(
      true,
    );
    expect(attentionCountOf({ items: [{ id: seeded.id, info }] }).count).toBe(0);
  });

  it('does not draw the loose failed agent row for ended failures on the board', () => {
    const seeded = seed({ threads: STALE_THREADS });
    const state = useAppStore.getState();
    const agents = state.sessionPhaseRuns[seeded.id] ?? [];
    const settledAt = sessionSettleOf({ state, sessionId: seeded.id }).settledAt;
    const inputsWith = (endedAgentIds: ReadonlySet<Agent['id']>) =>
      boardInputsOf({
        agents,
        questions: [],
        views: [],
        rootTurns: {},
        ownSpendByAgentId: new Map(),
        endedAgentIds,
        now: 0,
      });

    const standing = failureStandingOf({ agents, settledAt });

    expect(inputsWith(new Set()).agents.filter((agent) => agent.isFailed)).toHaveLength(2);
    expect(inputsWith(standing.endedAgentIds).agents.filter((agent) => agent.isFailed)).toEqual([]);
  });

  it('keeps asking while the same threads sit on an open request of an attached branch', () => {
    const seeded = seed({
      threads: STALE_THREADS,
      detachedState: 'open',
      isDetachedAttached: true,
    });
    const info = infoOf(seeded);

    expect(info.stage).toBe('attention');
    expect(info.attention).toBe('fix-couldnt-fix');
    expect(attentionCountOf({ items: [{ id: seeded.id, info }] }).count).toBe(1);
  });

  it('brings the threads back when a closed request reopens', () => {
    const seeded = seed({ threads: failedThreads({ prNumber: 63 }) });
    expect(infoOf(seeded).stage).toBe('done');

    useAppStore.setState({
      sessionMounts: {
        [seeded.id]: [
          viewOf({ id: SHIPPED_A, isAttached: true }),
          viewOf({ id: SHIPPED_B, isAttached: true }),
          viewOf({ id: REMOVED_C, isAttached: true }),
          viewOf({ id: REMOVED_D, isAttached: false }),
        ],
      },
      mountPrLinks: {
        ...useAppStore.getState().mountPrLinks,
        [REMOVED_C]: linkOf({ mountId: REMOVED_C, prNumber: 63, state: 'open' }),
      },
    });

    expect(infoOf(seeded).attention).toBe('fix-couldnt-fix');
  });

  it('keeps the threads while no request data is loaded', () => {
    const seeded = seed({ threads: failedThreads({ prNumber: 63 }) });
    useAppStore.setState({ mountPrLinks: {} });

    expect(infoOf(seeded).attention).toBe('fix-couldnt-fix');
  });

  it('still counts a failed note on an attached branch', () => {
    const seeded = seed({
      threads: [
        threadOf({ id: 'note-1', prNumber: null, state: 'failed', originKind: 'diff_comment' }),
      ],
    });

    expect(infoOf(seeded).attention).toBe('fix-couldnt-fix');
  });
});
