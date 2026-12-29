// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database, TransactionParams } from '@goodboy/db';
import type { MountId } from '@goodboy/types';

const h = vi.hoisted(() => ({
  db: null as unknown as Database,
  branchNames: ['ak/base'] as Array<string>,
  createWorktree: vi.fn(),
  changeWorktreeBranch: vi.fn(async () => ({ adopted: false })),
  inspectWorktree: vi.fn(async () => ({ kind: 'registered' }) as { kind: string }),
}));

vi.mock('@goodboy/ui', () => ({ formatError: (error: unknown) => String(error) }));

vi.mock('../features/settings/settings', () => ({ DEFAULT_BRANCH_PREFIX: 'ak' }));

vi.mock('../shared/lib/db', () => ({
  tauriDatabase: {
    exec: (sql: string) => h.db.exec(sql),
    execute: (sql: string, params?: ReadonlyArray<unknown>) => h.db.execute(sql, params),
    select: <T>(sql: string, params?: ReadonlyArray<unknown>) => h.db.select<T>(sql, params),
    transaction: (params: TransactionParams) => h.db.transaction(params),
  },
}));

vi.mock('../features/worktree/worktree', () => ({
  carryIntoWorktree: vi.fn(async () => []),
  worktreeSetupProposal: vi.fn(async () => null),
  createWorktree: h.createWorktree,
  changeWorktreeBranch: h.changeWorktreeBranch,
  invalidateLocalBranchesCache: vi.fn(),
  listBranchNames: vi.fn(async () => h.branchNames),
  inspectWorktree: h.inspectWorktree,
  removeWorktreeChecked: vi.fn(async () => ({ kind: 'removed', path: '' })),
  worktreeWriterStatus: vi.fn(async ({ path }: { path: string }) => ({
    path,
    holder: null,
    token: null,
    runId: null,
    isGranted: false,
    hasExited: false,
    waiting: [],
  })),
  removeWorktree: vi.fn(async () => undefined),
  removeSessionDirectory: vi.fn(async () => undefined),
  sessionDirExists: vi.fn(async () => true),
  worktreeStatus: vi.fn(async () => ({
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
    inProgress: null,
  })),
}));

import { insertSessionMount, listMountOperations, listSessionMounts } from '@goodboy/db';
import { createProjectMountsSlice } from '../store/slices/project-mounts/index';
import { plannedMountId } from '../store/slices/project-mounts/mountOperations';
import {
  createMountRecoveryDatabase,
  mountRecoveryFixture,
  RECOVERY_PROJECT_ID,
  RECOVERY_SESSION_ID,
  RECOVERY_WORKSPACE_ID,
} from './helpers/mountRecoveryDatabase';

type State = Record<string, unknown>;

const makeSlice = () => {
  const state: State = {
    sessions: [
      {
        id: RECOVERY_SESSION_ID,
        workspaceId: RECOVERY_WORKSPACE_ID,
        goal: 'Split the big pull request',
        providerPreference: { defaultProvider: 'claude' },
      },
    ],
    archivedSessions: {},
    projects: [
      {
        id: RECOVERY_PROJECT_ID,
        workspaceId: RECOVERY_WORKSPACE_ID,
        kind: 'repo',
        name: 'API',
        rootPath: '/repo/api',
        baseBranch: 'main',
        overrides: {},
      },
    ],
    workspaceOverrides: {},
    sessionExternalTasks: {},
    sessionProjectMounts: {},
    sessionMounts: {},
    mountBranchObservations: {},
    sessionWorktrees: {},
    sessionBranches: {},
    sessionActiveProject: {},
    sessionActiveMount: {},
    sessionGithub: {},
    sessionProjectPrs: {},
    sessionSelectedPrNumber: {},
    terminalTabs: {},
    recordSessionEvent: vi.fn(async () => undefined),
    refreshSessionPr: vi.fn(async () => undefined),
    refreshSessionMr: vi.fn(async () => undefined),
    refreshSessionBitbucketPr: vi.fn(async () => undefined),
    reconcileOrphanWorktrees: vi.fn(async () => undefined),
  };
  const set = vi.fn((updater: Partial<State> | ((current: State) => Partial<State>)) => {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    Object.assign(state, patch);
  });
  return {
    state,
    slice: createProjectMountsSlice({ set: set as never, get: (() => state) as never }),
  };
};

let db: Database;

beforeEach(async () => {
  vi.clearAllMocks();
  db = await createMountRecoveryDatabase();
  h.db = db as never;
  h.branchNames = ['ak/base'];
  h.inspectWorktree.mockResolvedValue({ kind: 'registered' });
  h.createWorktree.mockImplementation(
    async (args: {
      branchName: string;
      parentDir: string;
      dirName: string;
      existingBranch?: string;
    }) => ({
      worktreePath: `${args.parentDir}/${args.dirName}`,
      branchName: args.existingBranch ?? args.branchName,
      slug: args.dirName,
      reused: false,
    }),
  );
});

const journal = async () => listMountOperations({ db, sessionId: RECOVERY_SESSION_ID });

describe('mount operations against a real database', () => {
  it('forks a new mount without claiming a mount id the journal cannot see yet', async () => {
    const { slice } = makeSlice();

    const mount = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
    });

    const rows = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    const operations = await journal();
    expect(rows.map((row) => row.id)).toEqual([mount.id]);
    expect(operations).toHaveLength(1);
    expect(operations[0]?.status).toBe('succeeded');
    expect(operations[0]?.mountId).toBe(mount.id);
  });

  it('forks two branches of one project into two mounts', async () => {
    const { slice } = makeSlice();

    const first = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
    });
    const second = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/second',
    });

    expect(second.id).not.toBe(first.id);
    expect(second.branch).toBe('ak/second');
    expect(second.worktreePath).not.toBe(first.worktreePath);
    const rows = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(rows).toHaveLength(2);
  });

  it('replays one request id into the same mount without cutting a second worktree', async () => {
    const { slice } = makeSlice();

    const first = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
      requestId: 'request-1',
    });
    const replayed = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
      requestId: 'request-1',
    });

    expect(replayed.id).toBe(first.id);
    expect(h.createWorktree).toHaveBeenCalledTimes(1);
    const rows = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(rows).toHaveLength(1);
  });

  it('keeps the id it planned when the folder failed and the request comes again', async () => {
    const { slice } = makeSlice();
    const request = {
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
      requestId: 'request-1',
    };
    h.createWorktree.mockRejectedValueOnce(new Error('No space left on device'));
    await expect(slice.forkMount(request)).rejects.toThrow();
    const [operation] = await journal();

    const mount = await slice.forkMount(request);

    expect(operation).toBeDefined();
    expect(mount.id).toBe(operation === undefined ? null : plannedMountId({ operation }));
    expect(await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID })).toHaveLength(1);
  });

  it('never replays a settled request onto a fork of another branch', async () => {
    const { slice } = makeSlice();

    const first = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
      requestId: 'request-1',
    });
    const second = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/second',
      requestId: 'request-1',
    });

    expect(second.id).not.toBe(first.id);
    expect(second.branch).toBe('ak/second');
    expect(h.createWorktree).toHaveBeenCalledTimes(2);
  });

  it('journals an attach against the mount row it already has', async () => {
    const mount = mountRecoveryFixture({
      id: 'mount-detached',
      branch: 'ak/base',
      position: 1,
      path: null,
      isAttached: false,
      diskState: 'removed',
    });
    await insertSessionMount({
      db,
      mount: { ...mount, lastWorktreePath: '/repo/api/.goodboy/worktrees/mount-detached' },
    });
    const { slice } = makeSlice();

    const attached = await slice.attachMount({
      sessionId: RECOVERY_SESSION_ID,
      mountId: 'mount-detached' as MountId,
      requestId: 'attach-1',
    });

    expect(attached.isAttached).toBe(true);
    const operations = await journal();
    expect(operations).toHaveLength(1);
    expect(operations[0]?.mountId).toBe('mount-detached');
    expect(operations[0]?.status).toBe('succeeded');
  });

  it('records a teammate branch picked from the list as adopted, with the remote commits', async () => {
    h.changeWorktreeBranch.mockResolvedValueOnce({ adopted: true });
    const { slice } = makeSlice();
    const own = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
    });

    const switched = await slice.switchMount({
      sessionId: RECOVERY_SESSION_ID,
      mountId: own.id,
      branch: 'grw-1348-cta-for-the-slot',
    });

    expect(h.changeWorktreeBranch).toHaveBeenCalledWith(
      expect.objectContaining({ branch: 'grw-1348-cta-for-the-slot', createNew: false }),
    );
    expect(switched.branch).toBe('grw-1348-cta-for-the-slot');
    const [row] = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(row?.branchOrigin).toBe('adopted');
  });

  it('keeps a branch the user typed fresh as created', async () => {
    const { slice } = makeSlice();
    const own = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
    });

    await slice.switchMount({
      sessionId: RECOVERY_SESSION_ID,
      mountId: own.id,
      branch: 'ak/second',
      createNew: true,
    });

    const [row] = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(row?.branch).toBe('ak/second');
    expect(row?.branchOrigin).toBe('created');
  });

  it('adopts the branch when a name typed as new turns out to track the remote', async () => {
    h.changeWorktreeBranch.mockResolvedValueOnce({ adopted: true });
    const { slice } = makeSlice();
    const own = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'ak/first',
    });

    await slice.switchMount({
      sessionId: RECOVERY_SESSION_ID,
      mountId: own.id,
      branch: 'grw-1348-cta-for-the-slot',
      createNew: true,
    });

    const [row] = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(row?.branchOrigin).toBe('adopted');
  });

  it('continues a teammate branch by its own name, with no workspace prefix, as adopted', async () => {
    const { slice } = makeSlice();

    const mount = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'grw-1348-cta-for-the-slot',
      adoptExistingBranch: true,
    });

    expect(h.createWorktree).toHaveBeenCalledWith(
      expect.objectContaining({
        existingBranch: 'grw-1348-cta-for-the-slot',
        branchName: 'grw-1348-cta-for-the-slot',
      }),
    );
    expect(mount.branch).toBe('grw-1348-cta-for-the-slot');
    const [row] = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(row?.branch).toBe('grw-1348-cta-for-the-slot');
    expect(row?.branchOrigin).toBe('adopted');
  });

  it('records a new worktree that tracked the remote as adopted', async () => {
    h.createWorktree.mockImplementationOnce(
      async (args: { branchName: string; parentDir: string; dirName: string }) => ({
        worktreePath: `${args.parentDir}/${args.dirName}`,
        branchName: args.branchName,
        slug: args.dirName,
        reused: false,
        trackedRemote: true,
      }),
    );
    const { slice } = makeSlice();

    await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'grw-1348-cta-for-the-slot',
    });

    const [row] = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(row?.branchOrigin).toBe('adopted');
  });

  it('keeps the journal honest when the fork is refused before any mount exists', async () => {
    h.createWorktree.mockRejectedValueOnce(new Error('git worktree add failed'));
    const { slice } = makeSlice();

    await expect(
      slice.forkMount({
        sessionId: RECOVERY_SESSION_ID,
        projectId: RECOVERY_PROJECT_ID,
        branch: 'ak/first',
      }),
    ).rejects.toThrow('git worktree add failed');

    const operations = await journal();
    expect(operations[0]?.status).toBe('failed');
    expect(operations[0]?.mountId).toBeNull();
    const rows = await listSessionMounts({ db, sessionId: RECOVERY_SESSION_ID });
    expect(rows).toHaveLength(0);
  });

  it('moves a requested name under the prefix but never renames an adopted branch', async () => {
    const { slice } = makeSlice();

    const created = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'feat/sensitive-paths',
    });
    const adopted = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'feat/sensitive-aliases',
      adoptExistingBranch: true,
    });

    expect(created.branch).toBe('ak/feat-sensitive-paths');
    expect(adopted.branch).toBe('feat/sensitive-aliases');
    expect(h.createWorktree).toHaveBeenLastCalledWith(
      expect.objectContaining({ existingBranch: 'feat/sensitive-aliases' }),
    );
  });

  it('cuts a prefixed branch when the branch to adopt does not exist', async () => {
    h.createWorktree.mockRejectedValueOnce({ kind: 'branch_not_found' });
    const { slice } = makeSlice();

    const mount = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'feat/missing',
      adoptExistingBranch: true,
    });

    expect(mount.branch).toBe('ak/feat-missing');
  });

  it('records a branch adopted after the session loaded where the diff counters read it', async () => {
    const { slice, state } = makeSlice();
    state.sessionWorktreeRecords = { [RECOVERY_SESSION_ID]: [] };

    const mount = await slice.forkMount({
      sessionId: RECOVERY_SESSION_ID,
      projectId: RECOVERY_PROJECT_ID,
      branch: 'feat/sensitive-paths',
      adoptExistingBranch: true,
    });

    expect(mount.branch).toBe('feat/sensitive-paths');
    expect(state.sessionWorktreeRecords).toMatchObject({
      [RECOVERY_SESSION_ID]: [
        {
          id: mount.id,
          worktreePath: mount.worktreePath,
          branch: 'feat/sensitive-paths',
          projectId: RECOVERY_PROJECT_ID,
          branchOrigin: 'adopted',
        },
      ],
    });
    expect(state.sessionProjectMounts).toMatchObject({
      [RECOVERY_SESSION_ID]: [{ worktreePath: mount.worktreePath, baseBranch: 'main' }],
    });
  });
});
