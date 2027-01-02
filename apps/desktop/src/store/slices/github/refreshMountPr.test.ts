// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  IsoDateTime,
  MountId,
  MountPullRequestLink,
  ProjectId,
  PullRequestState,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';

type ListPrs = (
  runner: unknown,
  repo: string,
  branch: string,
  opts: Readonly<Record<string, unknown>>,
) => Promise<ReadonlyArray<PullRequestState>>;

type PullRequestLookup =
  { readonly kind: 'found'; readonly pr: PullRequestState } | { readonly kind: 'gone' };

type Lookup = (params: {
  readonly repo: string;
  readonly number: number;
}) => Promise<PullRequestLookup>;

const h = vi.hoisted(() => ({
  detectRepoSlug: vi.fn(async () => null as string | null),
  listPrsForBranch: vi.fn<ListPrs>(async () => []),
  lookupPullRequest: vi.fn<Lookup>(async (): Promise<PullRequestLookup> => ({ kind: 'gone' })),
  fetchLinkedIssues: vi.fn(async () => []),
  links: [] as Array<MountPullRequestLink>,
}));

vi.mock('@goodboy/core/github', async (importOriginal) => ({
  isGithubUnreachable: (await importOriginal<typeof import('@goodboy/core/github')>())
    .isGithubUnreachable,
  detectRepoSlug: h.detectRepoSlug,
  listPrsForBranch: h.listPrsForBranch,
  lookupPullRequest: h.lookupPullRequest,
  fetchLinkedIssues: h.fetchLinkedIssues,
  toCachedPullRequest: vi.fn(() => null),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    listMountPullRequestLinks: vi.fn(async ({ mountId }: { readonly mountId: MountId }) =>
      h.links.filter((link) => link.mountId === mountId),
    ),
    upsertMountPullRequestLink: vi.fn(async ({ link }: { readonly link: MountPullRequestLink }) => {
      const index = h.links.findIndex(
        (candidate) =>
          candidate.mountId === link.mountId &&
          candidate.host === link.host &&
          candidate.repoSlug === link.repoSlug &&
          candidate.prNumber === link.prNumber,
      );
      if (index >= 0) {
        h.links.splice(index, 1, link);
      } else {
        h.links.push(link);
      }
      return true;
    }),
    upsertGithubPrCache: vi.fn(async () => undefined),
  }),
);

vi.mock('@goodboy/ui', () => ({
  formatError: (error: unknown) => (error instanceof Error ? error.message : String(error)),
}));

vi.mock('../../../features/integrations/github/github', () => ({
  tauriGhRunner: { run: vi.fn() },
}));

vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));

import { refreshSessionPr } from './refreshSessionPr';
import type { GetFn, SetFn } from './types';

const SESSION_ID = 'session-1' as SessionId;
const WORKSPACE_ID = 'ws-1' as WorkspaceId;
const PROJECT_ID = 'project-1' as ProjectId;
const OTHER_PROJECT_ID = 'project-2' as ProjectId;
const M1 = 'mount-1' as MountId;
const M2 = 'mount-2' as MountId;

type MountParams = {
  readonly id: MountId;
  readonly projectId?: ProjectId;
  readonly branch: string;
  readonly repoSlug?: string | null;
  readonly revision?: number;
};

const mountView = ({
  id,
  projectId = PROJECT_ID,
  branch,
  repoSlug = 'acme/web',
  revision = 1,
}: MountParams): unknown => ({
  id,
  sessionId: SESSION_ID,
  projectId,
  mountName: 'repo',
  worktreePath: `/repo/.goodboy/worktrees/${id}`,
  lastWorktreePath: null,
  repoRoot: '/repo',
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  repoSlug,
  isAttached: true,
  diskState: 'present',
  revision,
  createdAt: '2026-09-01T00:00:00.000Z' as IsoDateTime,
  updatedAt: '2026-09-01T00:00:00.000Z' as IsoDateTime,
});

type PrParams = {
  readonly number: number;
  readonly repo?: string;
  readonly branch: string;
  readonly state?: PullRequestState['state'];
};

const makePr = ({
  number,
  repo = 'acme/web',
  branch,
  state = 'open',
}: PrParams): PullRequestState =>
  ({
    number,
    title: `pr ${number}`,
    url: `https://github.com/${repo}/pull/${number}`,
    state,
    mergeable: true,
    checks: 'success',
    baseBranch: 'main',
    headBranch: branch,
    isDraft: false,
    reviewDecision: null,
    body: '',
    updatedAt: '2026-09-01T00:00:00.000Z',
  }) as PullRequestState;

const harness = (mounts: ReadonlyArray<unknown>) => {
  const state: Record<string, unknown> = {
    sessions: [{ id: SESSION_ID, workspaceId: WORKSPACE_ID }],
    projects: [{ id: PROJECT_ID }, { id: OTHER_PROJECT_ID }],
    sessionProjectMounts: {},
    sessionMounts: { [SESSION_ID]: mounts },
    sessionActiveMount: { [SESSION_ID]: M1 },
    sessionActiveProject: { [SESSION_ID]: PROJECT_ID },
    mountGithub: {},
    mountSelectedPr: {},
    sessionGithub: {},
    sessionProjectPrs: {},
    sessionSelectedPrNumber: {},
    recordSessionEventOnce: vi.fn(async () => undefined),
    runAfterMergeCleanup: vi.fn(async () => ({ kind: 'kept' })),
  };
  const set = ((updater: unknown) => {
    const changes =
      typeof updater === 'function' ? (updater as (s: unknown) => object)(state) : updater;
    Object.assign(state, changes);
  }) as unknown as SetFn;
  const get = (() => state) as unknown as GetFn;
  return { state, set, get };
};

const mountGithubOf = (state: Record<string, unknown>, mountId: MountId) =>
  (
    state.mountGithub as Record<
      string,
      {
        prs: ReadonlyArray<PullRequestState>;
        pr: PullRequestState | null;
        error: string | null;
        failedAt: string | null;
      }
    >
  )[mountId];

beforeEach(() => {
  h.links.length = 0;
  h.detectRepoSlug.mockReset();
  h.detectRepoSlug.mockResolvedValue(null);
  h.listPrsForBranch.mockReset();
  h.listPrsForBranch.mockResolvedValue([]);
  h.lookupPullRequest.mockReset();
  h.lookupPullRequest.mockResolvedValue({ kind: 'gone' });
  h.fetchLinkedIssues.mockReset();
  h.fetchLinkedIssues.mockResolvedValue([]);
});

describe('refreshSessionPr across mounts', () => {
  it('keeps a separate pull request on each branch of the same repository', async () => {
    const { state, set, get } = harness([
      mountView({ id: M1, branch: 'ak/part-one' }),
      mountView({ id: M2, branch: 'ak/part-two' }),
    ]);
    h.listPrsForBranch.mockImplementation(async (_runner, _repo, branch) =>
      branch === 'ak/part-one'
        ? [makePr({ number: 11, branch })]
        : [makePr({ number: 12, branch })],
    );

    await refreshSessionPr(set, get)(SESSION_ID);

    expect(mountGithubOf(state, M1)?.pr?.number).toBe(11);
    expect(mountGithubOf(state, M2)?.pr?.number).toBe(12);
    expect(h.links.map((link) => link.prNumber).sort()).toEqual([11, 12]);
  });

  it('uses the requests a batched sweep already fetched without asking gh again', async () => {
    const { state, set, get } = harness([mountView({ id: M1, branch: 'ak/part-one' })]);
    h.listPrsForBranch.mockRejectedValue(new Error('must not run'));

    await refreshSessionPr(set, get)(SESSION_ID, {
      mountId: M1,
      prefetched: [makePr({ number: 21, branch: 'ak/part-one' })],
    });

    expect(h.listPrsForBranch).not.toHaveBeenCalled();
    expect(mountGithubOf(state, M1)?.pr?.number).toBe(21);
  });

  it('restores each mount request from its persisted link after a restart', async () => {
    const first = harness([
      mountView({ id: M1, branch: 'ak/part-one' }),
      mountView({ id: M2, branch: 'ak/part-two' }),
    ]);
    h.listPrsForBranch.mockImplementation(async (_runner, _repo, branch) =>
      branch === 'ak/part-one'
        ? [makePr({ number: 11, branch })]
        : [makePr({ number: 12, branch })],
    );
    await refreshSessionPr(first.set, first.get)(SESSION_ID);

    const restarted = harness([
      mountView({ id: M1, branch: 'ak/part-one', repoSlug: null }),
      mountView({ id: M2, branch: 'ak/part-two', repoSlug: null }),
    ]);
    h.detectRepoSlug.mockResolvedValue(null);

    await refreshSessionPr(restarted.set, restarted.get)(SESSION_ID);

    expect(mountGithubOf(restarted.state, M1)?.prs.map((pr) => pr.number)).toEqual([11]);
    expect(mountGithubOf(restarted.state, M2)?.prs.map((pr) => pr.number)).toEqual([12]);
  });

  it('does not collide on the same request number in two repositories', async () => {
    const { state, set, get } = harness([
      mountView({ id: M1, branch: 'ak/topic' }),
      mountView({ id: M2, projectId: OTHER_PROJECT_ID, branch: 'ak/topic', repoSlug: 'acme/api' }),
    ]);
    h.listPrsForBranch.mockImplementation(async (_runner, repo, branch) => [
      makePr({ number: 42, repo, branch }),
    ]);

    await refreshSessionPr(set, get)(SESSION_ID);

    expect(mountGithubOf(state, M1)?.pr?.url).toBe('https://github.com/acme/web/pull/42');
    expect(mountGithubOf(state, M2)?.pr?.url).toBe('https://github.com/acme/api/pull/42');
    expect(h.links.map((link) => link.repoSlug).sort()).toEqual(['acme/api', 'acme/web']);
  });

  it('discards a branch fetch whose mount revision moved on while it was in flight', async () => {
    const { state, set, get } = harness([mountView({ id: M1, branch: 'ak/topic' })]);
    h.listPrsForBranch.mockImplementation(async (_runner, _repo, branch) => {
      state.sessionMounts = {
        [SESSION_ID]: [mountView({ id: M1, branch: 'ak/other', revision: 2 })],
      };
      return [makePr({ number: 11, branch })];
    });

    await refreshSessionPr(set, get)(SESSION_ID);

    expect(mountGithubOf(state, M1)?.pr).toBeNull();
  });

  it('keeps a provider failure on the mount that saw it', async () => {
    const { state, set, get } = harness([
      mountView({ id: M1, branch: 'ak/part-one' }),
      mountView({ id: M2, branch: 'ak/part-two' }),
    ]);
    h.listPrsForBranch.mockImplementation(async (_runner, _repo, branch) => {
      if (branch === 'ak/part-one') {
        throw new Error('authentication failed');
      }
      return [makePr({ number: 12, branch })];
    });

    await refreshSessionPr(set, get)(SESSION_ID);

    expect(mountGithubOf(state, M1)?.error).toBe('authentication failed');
    expect(mountGithubOf(state, M2)?.error).toBeNull();
    expect(mountGithubOf(state, M2)?.pr?.number).toBe(12);
  });

  it('records a discovery once per request and nothing on a repeat poll', async () => {
    const { state, set, get } = harness([mountView({ id: M1, branch: 'ak/topic' })]);
    h.listPrsForBranch.mockResolvedValue([makePr({ number: 11, branch: 'ak/topic' })]);

    await refreshSessionPr(set, get)(SESSION_ID);
    await refreshSessionPr(set, get)(SESSION_ID, { force: true });

    const record = state.recordSessionEventOnce as ReturnType<typeof vi.fn>;
    const kinds = record.mock.calls.map((call) => (call[0] as { kind: string }).kind);
    expect(kinds).toEqual(['pr_discovered']);
  });

  describe('when a poll answers empty for a known request', () => {
    const BRANCH = 'hl/feat-center-home-page';

    const knownDraft = async () => {
      const seeded = harness([mountView({ id: M1, branch: BRANCH })]);
      h.listPrsForBranch.mockResolvedValueOnce([
        { ...makePr({ number: 9966, branch: BRANCH }), isDraft: true, state: 'draft' },
      ]);
      await refreshSessionPr(seeded.set, seeded.get)(SESSION_ID);
      h.listPrsForBranch.mockResolvedValueOnce([]);
      return seeded;
    };

    it('marks the request closed and not a draft when the host cannot find it', async () => {
      const { state, set, get } = await knownDraft();
      h.lookupPullRequest.mockResolvedValueOnce({ kind: 'gone' });

      await refreshSessionPr(set, get)(SESSION_ID, { force: true });

      expect(h.lookupPullRequest).toHaveBeenCalledWith(
        expect.objectContaining({ repo: 'acme/web', number: 9966 }),
      );
      expect(mountGithubOf(state, M1)?.pr).toMatchObject({
        number: 9966,
        state: 'closed',
        isDraft: false,
      });
      expect(mountGithubOf(state, M1)?.error).toBeNull();
      expect(h.links.find((link) => link.prNumber === 9966)?.state).toBe('closed');
    });

    it('takes the closed state the host reports for the request', async () => {
      const { state, set, get } = await knownDraft();
      h.lookupPullRequest.mockResolvedValueOnce({
        kind: 'found',
        pr: makePr({ number: 9966, branch: BRANCH, state: 'closed' }),
      });

      await refreshSessionPr(set, get)(SESSION_ID, { force: true });

      expect(mountGithubOf(state, M1)?.pr?.state).toBe('closed');
      expect(h.links.find((link) => link.prNumber === 9966)?.state).toBe('closed');
    });

    it('takes the merged state the host reports for the request', async () => {
      const { state, set, get } = await knownDraft();
      h.lookupPullRequest.mockResolvedValueOnce({
        kind: 'found',
        pr: makePr({ number: 9966, branch: BRANCH, state: 'merged' }),
      });

      await refreshSessionPr(set, get)(SESSION_ID, { force: true });

      expect(mountGithubOf(state, M1)?.pr?.state).toBe('merged');
      expect(h.links.find((link) => link.prNumber === 9966)?.state).toBe('merged');
    });

    it('keeps the request open when the host still has it open', async () => {
      const { state, set, get } = await knownDraft();
      h.lookupPullRequest.mockResolvedValueOnce({
        kind: 'found',
        pr: makePr({ number: 9966, branch: BRANCH }),
      });

      await refreshSessionPr(set, get)(SESSION_ID, { force: true });

      expect(mountGithubOf(state, M1)?.pr).toMatchObject({ number: 9966, state: 'open' });
    });

    it('keeps the old state and the error when the lookup fails on the network', async () => {
      const { state, set, get } = await knownDraft();
      h.lookupPullRequest.mockRejectedValueOnce(new Error('network down'));

      await refreshSessionPr(set, get)(SESSION_ID, { force: true });

      expect(mountGithubOf(state, M1)?.pr).toMatchObject({ number: 9966, state: 'draft' });
      expect(mountGithubOf(state, M1)?.error).toBe('network down');
      expect(h.links.find((link) => link.prNumber === 9966)?.state).toBe('draft');
    });

    it('does not ask the host again about a request it already settled', async () => {
      const { state, set, get } = await knownDraft();
      h.lookupPullRequest.mockResolvedValueOnce({ kind: 'gone' });
      await refreshSessionPr(set, get)(SESSION_ID, { force: true });
      h.lookupPullRequest.mockClear();
      h.listPrsForBranch.mockResolvedValueOnce([]);

      await refreshSessionPr(set, get)(SESSION_ID, { force: true });

      expect(h.lookupPullRequest).not.toHaveBeenCalled();
      expect(mountGithubOf(state, M1)?.pr?.state).toBe('closed');
    });
  });

  it('drops the answer of an older poll that finishes after a newer one', async () => {
    const { state, set, get } = harness([mountView({ id: M1, branch: 'ak/topic' })]);
    let releaseOlder: (prs: ReadonlyArray<PullRequestState>) => void = () => undefined;
    h.listPrsForBranch.mockImplementationOnce(
      () =>
        new Promise<ReadonlyArray<PullRequestState>>((resolve) => {
          releaseOlder = resolve;
        }),
    );
    h.listPrsForBranch.mockResolvedValueOnce([
      makePr({ number: 31, branch: 'ak/topic', state: 'merged' }),
    ]);

    const older = refreshSessionPr(set, get)(SESSION_ID);
    await refreshSessionPr(set, get)(SESSION_ID, { force: true });
    releaseOlder([makePr({ number: 31, branch: 'ak/topic' })]);
    await older;

    expect(mountGithubOf(state, M1)?.pr?.state).toBe('merged');
  });

  it('never persists the link of an older poll that finishes after a newer one', async () => {
    const { set, get } = harness([mountView({ id: M1, branch: 'ak/topic' })]);
    let releaseOlder: (prs: ReadonlyArray<PullRequestState>) => void = () => undefined;
    h.listPrsForBranch.mockImplementationOnce(
      () =>
        new Promise<ReadonlyArray<PullRequestState>>((resolve) => {
          releaseOlder = resolve;
        }),
    );
    h.listPrsForBranch.mockResolvedValueOnce([
      makePr({ number: 31, branch: 'ak/topic', state: 'merged' }),
    ]);

    const older = refreshSessionPr(set, get)(SESSION_ID);
    await refreshSessionPr(set, get)(SESSION_ID, { force: true });
    releaseOlder([makePr({ number: 31, branch: 'ak/topic' })]);
    await older;

    expect(h.links.map((link) => link.state)).toEqual(['merged']);
  });

  it('keeps the known request when a later poll fails', async () => {
    const { state, set, get } = harness([
      mountView({ id: M1, branch: 'hl/feat-center-home-page' }),
    ]);
    h.listPrsForBranch.mockResolvedValueOnce([
      makePr({ number: 9995, branch: 'hl/feat-center-home-page' }),
    ]);
    await refreshSessionPr(set, get)(SESSION_ID);

    h.listPrsForBranch.mockRejectedValueOnce(new Error('network down'));
    await refreshSessionPr(set, get)(SESSION_ID, { force: true });

    expect(mountGithubOf(state, M1)?.pr?.number).toBe(9995);
    expect(mountGithubOf(state, M1)?.error).toBe('network down');
  });

  it('drops the request when the mount moved to a branch the provider has none for', async () => {
    const { state, set, get } = harness([
      mountView({ id: M1, branch: 'hl/feat-center-home-page' }),
    ]);
    h.listPrsForBranch.mockResolvedValueOnce([
      makePr({ number: 9995, branch: 'hl/feat-center-home-page' }),
    ]);
    await refreshSessionPr(set, get)(SESSION_ID);

    state.sessionMounts = {
      [SESSION_ID]: [mountView({ id: M1, branch: 'hl/feat-ledger-export', revision: 2 })],
    };
    h.listPrsForBranch.mockResolvedValueOnce([]);
    await refreshSessionPr(set, get)(SESSION_ID, { force: true });

    expect(mountGithubOf(state, M1)?.pr).toBeNull();
  });
});
