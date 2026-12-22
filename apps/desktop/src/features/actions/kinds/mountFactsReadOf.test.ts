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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type SessionId,
  type WorktreeStatus,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { FactReads } from '../../../shared/lib/factRead';
import type { RemoteHostKind } from '../../../shared/utils/remoteHost';
import { resolveActions } from '../resolveActions';
import { MOUNT_KIND } from './mount';
import type { MountFacts } from './mountFacts';
import { mountFactsReadOf } from './mountFactsReadOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments' });
const FAILED_AT = brandId<IsoDateTime>({ value: '2026-12-22T10:00:00.000Z' });

const STATUS: WorktreeStatus = {
  branch: 'hl/fix-duplicate-credit',
  head: 'abc123',
  headSubject: 'Fix duplicate credit',
  upstreamDistance: { kind: 'known', ahead: 3, behind: 0 },
  mainDistance: { kind: 'known', ahead: 3, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/hl/fix-duplicate-credit',
  inProgress: null,
};

const VIEW = {
  projectId: PROJECT_ID,
  worktreePath: '/work/payments-api',
  isAttached: true,
  baseBranch: null,
};

const FACTS: MountFacts = {
  sessionId: SESSION_ID,
  mountId: MOUNT_ID,
  projectId: PROJECT_ID,
  label: 'hl/fix-duplicate-credit',
  branch: 'hl/fix-duplicate-credit',
  baseBranch: 'main',
  mountBaseBranch: null,
  worktreePath: '/work/payments-api',
  keptPath: '/work/payments-api',
  isRepo: true,
  isClosed: false,
  isBranchGone: false,
  canRestoreBranch: false,
  pr: null,
  requestLabel: null,
  requestNumber: null,
  requestProvider: null,
  createProvider: 'github',
  ahead: 3,
  unpushed: 3,
  behind: 0,
  dirty: 0,
  isDiverged: false,
  onlyOnline: null,
  isRebasing: false,
  rebaseConflict: null,
  autoBlockedReason: null,
  comments: 0,
  isScribeWriting: false,
  blockers: [],
  editors: [],
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const readsOf = ({ remoteKind }: { readonly remoteKind: RemoteHostKind }): FactReads =>
  mountFactsReadOf({
    state: useAppStore.getState(),
    sessionId: SESSION_ID,
    mountId: MOUNT_ID,
    view: VIEW,
    isRepo: true,
    status: STATUS,
    remoteKind,
  });

const idsOf = ({ reads }: { readonly reads: FactReads }): ReadonlyArray<string> =>
  resolveActions({ definitions: MOUNT_KIND.actions, facts: FACTS, reads }).map(
    (action) => action.id,
  );

const failedFetch = {
  fetchedAt: null,
  failedAt: FAILED_AT,
  loading: false,
  error: 'the host did not answer',
};

describe('the host read of a mount', () => {
  it('keeps Push when the GitHub read failed and git answers', () => {
    useAppStore.setState({
      mountGithub: {
        [MOUNT_ID]: {
          ...failedFetch,
          pr: null,
          linkedIssues: [],
          detail: null,
          detailFetchedAt: null,
          detailLoading: false,
          detailError: null,
          mountId: MOUNT_ID,
          projectId: PROJECT_ID,
          revision: 0,
          repository: null,
          host: null,
          branch: FACTS.branch,
          prs: [],
          links: [],
        },
      },
    });
    const reads = readsOf({ remoteKind: 'github' });

    expect(reads).toEqual({ git: 'read', host: 'failed' });
    expect(idsOf({ reads })).toContain('mount.push');
    expect(idsOf({ reads })).not.toContain('mount.createPullRequest');
  });

  it('keeps Push when the GitLab read failed and git answers', () => {
    useAppStore.setState({
      mountRequests: {
        [MOUNT_ID]: {
          ...failedFetch,
          kind: 'gitlab',
          mountId: MOUNT_ID,
          projectId: PROJECT_ID,
          revision: 0,
          host: null,
          branch: FACTS.branch,
          links: [],
          projectPath: null,
          mr: null,
          mrs: [],
        },
      },
    });
    const reads = readsOf({ remoteKind: 'gitlab' });

    expect(reads).toEqual({ git: 'read', host: 'failed' });
    expect(idsOf({ reads })).toContain('mount.push');
    expect(idsOf({ reads })).not.toContain('mount.createPullRequest');
  });

  it('keeps Push when the Bitbucket read failed and git answers', () => {
    useAppStore.setState({
      mountRequests: {
        [MOUNT_ID]: {
          ...failedFetch,
          kind: 'bitbucket',
          mountId: MOUNT_ID,
          projectId: PROJECT_ID,
          revision: 0,
          host: null,
          branch: FACTS.branch,
          links: [],
          repo: null,
          repository: null,
          pr: null,
          prs: [],
          checks: null,
          reviewDecision: null,
          selected: null,
        },
      },
    });
    const reads = readsOf({ remoteKind: 'other' });

    expect(reads).toEqual({ git: 'read', host: 'failed' });
    expect(idsOf({ reads })).toContain('mount.push');
  });

  it('reads as pending while nobody asked the host, so the deadline can settle it', () => {
    expect(readsOf({ remoteKind: 'github' })).toEqual({ git: 'read', host: 'reading' });
  });

  it('has nothing to ask when the folder has no remote', () => {
    expect(readsOf({ remoteKind: 'none' })).toEqual({ git: 'read', host: 'read' });
  });
});
