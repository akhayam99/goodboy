// @vitest-environment node
import { ALL_READ } from '../../../shared/lib/allRead';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  IsoDateTime,
  MountId,
  ProjectId,
  PullRequestHost,
  PullRequestState,
  SessionId,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { MountGithubState } from '../../../store/types';
import type { MountRequestState } from '../../../store/slices/mount-request/state';
import { brandedId } from '../../history/testing/brandedId';
import { readingActionsOf } from '../readingActionsOf';
import { resolveActions } from '../resolveActions';
import { PULL_REQUEST_KIND } from './pullRequest';

const SESSION_ID = brandedId<SessionId>({ value: 'session-harborline' });
const PROJECT_ID = brandedId<ProjectId>({ value: 'project-payments-api' });
const MOUNT_ID = brandedId<MountId>({ value: 'mount-payments-api' });
const STAMP = brandedId<IsoDateTime>({ value: '2026-12-01T08:00:00.000Z' });
const HOSTS: ReadonlyArray<PullRequestHost> = ['github', 'gitlab', 'bitbucket'];

const MOUNT: SessionProjectMount = {
  mountId: MOUNT_ID,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: '/worktrees/hl-fix-credit',
  lastWorktreePath: '/worktrees/hl-fix-credit',
  repoRoot: '/repos/payments-api',
  branch: 'hl/fix-credit',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const PR: PullRequestState = {
  number: 42,
  title: 'Stop retried webhooks posting a second credit',
  url: 'https://example.com/harborline/payments-api/pull/42',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: MOUNT.branch,
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: STAMP,
  author: { login: 'nadia-p', avatarUrl: null },
};

type FetchParams = {
  readonly isRead: boolean;
  readonly pr: PullRequestState | null;
};

const githubOf = ({ isRead, pr }: FetchParams): MountGithubState => ({
  pr,
  linkedIssues: [],
  fetchedAt: isRead ? STAMP : null,
  failedAt: null,
  loading: !isRead,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
  mountId: MOUNT_ID,
  projectId: PROJECT_ID,
  revision: 1,
  repository: 'harborline/payments-api',
  host: 'github.com',
  branch: MOUNT.branch,
  prs: pr === null ? [] : [pr],
  links: [],
});

type RequestParams = {
  readonly host: 'gitlab' | 'bitbucket';
  readonly isRead: boolean;
};

const requestOf = ({ host, isRead }: RequestParams): MountRequestState => {
  const base = {
    mountId: MOUNT_ID,
    projectId: PROJECT_ID,
    revision: 1,
    host: `${host}.example.com`,
    branch: MOUNT.branch,
    links: [],
    fetchedAt: isRead ? STAMP : null,
    failedAt: null,
    loading: !isRead,
    error: null,
  };
  if (host === 'gitlab') {
    return { ...base, kind: 'gitlab', projectPath: null, mr: null, mrs: [] };
  }
  return {
    ...base,
    kind: 'bitbucket',
    repo: null,
    repository: null,
    pr: null,
    prs: [],
    checks: null,
    reviewDecision: null,
    selected: null,
  };
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type SeedParams = {
  readonly host: PullRequestHost;
  readonly isRead: boolean;
  readonly viewer?: string;
};

const seed = ({ host, isRead, viewer }: SeedParams): void => {
  useAppStore.setState({
    sessions: [
      aSession({
        id: SESSION_ID,
        workspaceId: brandedId<WorkspaceId>({ value: 'workspace-harborline' }),
      }),
    ],
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api' })],
    sessionActiveMount: { [SESSION_ID]: MOUNT_ID },
    sessionActiveProject: { [SESSION_ID]: PROJECT_ID },
    sessionProjectMounts: { [SESSION_ID]: [MOUNT] },
    sessionGithub: {},
    mountGithub: host === 'github' ? { [MOUNT_ID]: githubOf({ isRead, pr: null }) } : {},
    mountRequests: host === 'github' ? {} : { [MOUNT_ID]: requestOf({ host, isRead }) },
    githubStatus: viewer === undefined ? null : { mode: 'gh-cli', available: true, user: viewer },
  });
};

type FactsParams = { readonly host: PullRequestHost };

const readOf = ({ host }: FactsParams) => {
  const state = useAppStore.getState();
  const facts = PULL_REQUEST_KIND.facts({
    state,
    target: { kind: 'pullRequest', sessionId: SESSION_ID, mountId: MOUNT_ID, prNumber: null, host },
  });
  if (facts === null) {
    throw new Error('no facts');
  }
  const reads = PULL_REQUEST_KIND.readOf?.({ facts }) ?? ALL_READ;
  const ids = resolveActions({ definitions: PULL_REQUEST_KIND.actions, facts, reads }).map(
    (action) => action.id,
  );
  const reading = readingActionsOf({ definitions: PULL_REQUEST_KIND.actions, reads }).map(
    (action) => action.id,
  );
  return { read: reads.record, ids, reading };
};

beforeEach(async () => {
  await resetStoryStore();
});

describe.each(HOSTS)('the pull request actions on %s', (host) => {
  it('does not offer Create while the request has not been read', () => {
    seed({ host, isRead: false });

    const result = readOf({ host });

    expect(result.read).toBe('reading');
    expect(result.ids).not.toContain('pullRequest.create');
  });

  it('holds a skeleton slot for Create and the review while it reads', () => {
    seed({ host, isRead: false });

    const result = readOf({ host });

    expect(result.reading).toContain('pullRequest.writeReview');
    expect(result.reading).toContain('pullRequest.create');
  });

  it('offers Create once the read says there is no request', () => {
    seed({ host, isRead: true });

    const result = readOf({ host });

    expect(result.read).toBe('read');
    expect(result.reading).toEqual([]);
    expect(result.ids.includes('pullRequest.create')).toBe(host !== 'bitbucket');
  });
});

describe('the review action on GitHub', () => {
  it('waits for the viewer before it decides the pull request is not yours', () => {
    seed({ host: 'github', isRead: true });
    useAppStore.setState({
      mountGithub: { [MOUNT_ID]: githubOf({ isRead: true, pr: PR }) },
    });

    const waiting = readOf({ host: 'github' });

    expect(waiting.read).toBe('reading');
    expect(waiting.ids).not.toContain('pullRequest.writeReview');
    expect(waiting.reading).toContain('pullRequest.writeReview');
  });

  it('offers Write review once the viewer is another person', () => {
    seed({ host: 'github', isRead: true, viewer: 'tomas-r' });
    useAppStore.setState({
      mountGithub: { [MOUNT_ID]: githubOf({ isRead: true, pr: PR }) },
    });

    const result = readOf({ host: 'github' });

    expect(result.read).toBe('read');
    expect(result.ids).toContain('pullRequest.writeReview');
  });

  it('does not offer Write review on your own pull request', () => {
    seed({ host: 'github', isRead: true, viewer: 'nadia-p' });
    useAppStore.setState({
      mountGithub: { [MOUNT_ID]: githubOf({ isRead: true, pr: PR }) },
    });

    expect(readOf({ host: 'github' }).ids).not.toContain('pullRequest.writeReview');
  });
});
