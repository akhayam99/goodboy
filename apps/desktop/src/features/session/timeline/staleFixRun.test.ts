// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type MountId,
  type MountPullRequestLink,
  type ResolveThread,
  type SessionMountView,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { at, paymentsApi, seedColumn, sessionOf } from '../../workspace/testing/sessionColumn';
import { FIXTURE_SESSION } from '../../auto/testing/autoViewFixtures';
import { liveThreadsOf } from '../../../store/slices/resolve/liveThreads/liveThreadsOf';
import {
  resolveFactsByAgentId,
  withoutStaleAttempts,
  type ResolveAttemptLike,
} from './resolveActivity';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const DATE = at('2026-10-07T09:00:00.000Z');
const MOUNT = brandId<MountId>({ value: 'mount-shipped' });
const FIX_RUN = brandId<AgentId>({ value: 'agent-fix-run' });

const view: SessionMountView = {
  id: MOUNT,
  sessionId: FIXTURE_SESSION,
  projectId: paymentsApi.id,
  worktreePath: '/tmp/payments-api/shipped',
  lastWorktreePath: '/tmp/payments-api/shipped',
  branch: 'harborline/shipped',
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'payments-api',
  repoSlug: null,
  repoRoot: '/tmp/payments-api',
  isAttached: true,
  diskState: 'present',
  revision: 1,
  createdAt: DATE,
  updatedAt: DATE,
};

const link: MountPullRequestLink = {
  id: 'link-shipped',
  mountId: MOUNT,
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/payments-api',
  prNumber: 92,
  headBranch: 'harborline/shipped',
  baseBranch: 'main',
  url: 'https://example.test/pull/92',
  state: 'merged',
  snapshot: null,
  mergedAt: DATE,
  lastObservedAt: DATE,
  createdAt: DATE,
  updatedAt: DATE,
};

const threadOf = ({ id }: { readonly id: string }): ResolveThread => ({
  id,
  sessionId: FIXTURE_SESSION,
  projectId: paymentsApi.id,
  prNumber: 92,
  threadId: id,
  originKind: 'review_comment',
  diffCommentId: null,
  state: 'failed',
  stage: 'failed',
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

const attemptOf = ({
  threadIds,
}: {
  readonly threadIds: ReadonlyArray<string>;
}): ResolveAttemptLike => ({
  agentId: FIX_RUN,
  batchId: null,
  prNumber: 92,
  threadIds,
  phase: 'failed',
  createdAt: 1,
});

const staleIdsOf = (): ReadonlySet<string> => {
  const state = useAppStore.getState();
  const threads = state.sessionResolveThreads[FIXTURE_SESSION] ?? [];
  const live = new Set(
    liveThreadsOf({ state, sessionId: FIXTURE_SESSION, threads }).map((thread) => thread.threadId),
  );
  return new Set(
    threads.filter((thread) => !live.has(thread.threadId)).map((thread) => thread.threadId),
  );
};

const seed = (): void => {
  const session = { ...sessionOf({ goal: 'Harborline appointment card' }), id: FIXTURE_SESSION };
  seedColumn({ store: useAppStore, sessions: [session], currentSessionId: session.id });
  useAppStore.setState({
    sessionMounts: { [session.id]: [view] },
    sessionProjectMounts: {},
    mountGithub: {},
    mountRequests: {},
    mountPrLinks: { [MOUNT]: link },
    sessionResolveThreads: {
      [session.id]: [threadOf({ id: 'thread-a' }), threadOf({ id: 'thread-b' })],
    },
  });
};

const factsOf = ({ attempts }: { readonly attempts: ReadonlyArray<ResolveAttemptLike> }) =>
  resolveFactsByAgentId({
    attempts: withoutStaleAttempts({ attempts, staleThreadIds: staleIdsOf() }),
    reviews: [],
  });

describe('a failed fix run on a merged request', () => {
  it('leaves no fix run to own a failed or waiting row', () => {
    seed();
    const facts = factsOf({ attempts: [attemptOf({ threadIds: ['thread-a', 'thread-b'] })] });

    expect(facts.size).toBe(0);
  });

  it('still falls back for an attempt whose reviews have not loaded', () => {
    seed();
    const facts = factsOf({ attempts: [attemptOf({ threadIds: ['thread-unloaded'] })] });

    expect([...facts.values()].map((fact) => fact.state)).toEqual(['failed']);
  });

  it('keeps an attempt that mixes a stale thread with a live one', () => {
    seed();
    useAppStore.setState({
      sessionResolveThreads: {
        [FIXTURE_SESSION]: [
          ...(useAppStore.getState().sessionResolveThreads[FIXTURE_SESSION] ?? []),
          { ...threadOf({ id: 'thread-note' }), prNumber: null },
        ],
      },
    });
    const facts = factsOf({ attempts: [attemptOf({ threadIds: ['thread-a', 'thread-note'] })] });

    expect(facts.size).toBe(1);
  });
});
