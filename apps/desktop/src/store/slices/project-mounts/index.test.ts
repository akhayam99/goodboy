// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountId, ProjectId, SessionId } from '@goodboy/types';

type Row = {
  id: string;
  sessionId: string;
  projectId: string | null;
  worktreePath: string | null;
  lastWorktreePath: string | null;
  branch: string;
  baseBranch: string | null;
  parallelIndex: number;
  mountName: string | null;
  repoSlug: string | null;
  isAttached: boolean;
  diskState: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
};

const h = vi.hoisted(() => {
  const rows = new Map<string, Row>();
  const operations = new Map<string, Record<string, unknown>>();
  return {
    rows,
    operations,
    branchNames: ['ak/base'] as Array<string>,
    createWorktree: vi.fn(),
    changeWorktreeBranch: vi.fn(async () => ({ adopted: false })),
    listBranchNames: vi.fn(async () => h.branchNames),
    inspectWorktree: vi.fn(async () => ({ kind: 'registered' }) as { kind: string }),
    removeWorktreeChecked: vi.fn(
      async () =>
        ({ kind: 'removed', path: '' }) as {
          kind: string;
          path: string;
          reasons?: ReadonlyArray<string>;
        },
    ),
    sessionDirExists: vi.fn(async (_args: { path: string }) => true),
    updateSessionWriteDestination: vi.fn(async () => true),
    worktreeBranchHolder: vi.fn(async () => null as string | null),
    worktreeStatus: vi.fn(
      async () =>
        ({
          workingTree: {
            kind: 'known',
            staged: 0,
            unstaged: 0,
            untracked: 0,
            unmerged: 0,
            changed: 0,
          },
          inProgress: null,
        }) as {
          workingTree: Record<string, unknown>;
          inProgress: string | null;
          branch?: string | null;
        },
    ),
  };
});

vi.mock('@goodboy/ui', () => ({
  formatError: (error: unknown) =>
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { readonly message: unknown }).message)
      : String(error),
}));

vi.mock('../../../features/settings/settings', () => ({ DEFAULT_BRANCH_PREFIX: 'ak' }));

vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));

vi.mock('../../../features/worktree/worktree', () => ({
  createWorktree: h.createWorktree,
  changeWorktreeBranch: h.changeWorktreeBranch,
  invalidateLocalBranchesCache: vi.fn(),
  listBranchNames: h.listBranchNames,
  inspectWorktree: h.inspectWorktree,
  removeWorktreeChecked: h.removeWorktreeChecked,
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
  sessionDirExists: h.sessionDirExists,
  worktreeBranchHolder: h.worktreeBranchHolder,
  worktreeStatus: h.worktreeStatus,
  carryIntoWorktree: vi.fn(async () => []),
  worktreeSetupProposal: vi.fn(async () => null),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    getProjectValue: vi.fn(async () => null),
    listSessionMounts: vi.fn(async ({ sessionId }: { sessionId: string }) =>
      [...h.rows.values()].filter((row) => row.sessionId === sessionId),
    ),
    insertSessionMount: vi.fn(async ({ mount }: { mount: Row }) => {
      const owned = [...h.rows.values()].some(
        (row) => row.worktreePath !== null && row.worktreePath === mount.worktreePath,
      );
      if (owned) {
        throw new Error('worktreePath already owned');
      }
      h.rows.set(mount.id, { ...mount });
    }),
    updateSessionMountBranch: vi.fn(
      async ({
        mountId,
        branch,
        expectedRevision,
      }: {
        mountId: string;
        branch: string;
        expectedRevision: number;
      }) => {
        const row = h.rows.get(mountId);
        if (row === undefined || row.revision !== expectedRevision) {
          return false;
        }
        h.rows.set(mountId, { ...row, branch, revision: row.revision + 1 });
        return true;
      },
    ),
    updateSessionMountLifecycle: vi.fn(
      async ({
        mountId,
        worktreePath,
        isAttached,
        diskState,
        expectedRevision,
      }: {
        mountId: string;
        worktreePath: string | null;
        isAttached: boolean;
        diskState: string;
        expectedRevision: number;
      }) => {
        const row = h.rows.get(mountId);
        if (row === undefined || row.revision !== expectedRevision) {
          return false;
        }
        h.rows.set(mountId, {
          ...row,
          worktreePath,
          lastWorktreePath: worktreePath ?? row.worktreePath ?? row.lastWorktreePath,
          isAttached,
          diskState,
          revision: row.revision + 1,
        });
        return true;
      },
    ),
    getMountOperation: vi.fn(
      async ({ sessionId, requestId }: { sessionId: string; requestId: string }) =>
        h.operations.get(`${sessionId}:${requestId}`) ?? null,
    ),
    upsertMountOperation: vi.fn(async ({ operation }: { operation: Record<string, unknown> }) => {
      const mountId = operation['mountId'];
      if (typeof mountId === 'string' && !h.rows.has(mountId)) {
        throw new Error('Sqlite error: FOREIGN KEY constraint failed');
      }
      h.operations.set(`${operation['sessionId']}:${operation['requestId']}`, { ...operation });
    }),
    listMountOperations: vi.fn(async ({ sessionId }: { sessionId: string }) =>
      [...h.operations.values()].filter((operation) => operation['sessionId'] === sessionId),
    ),
    updateSessionWriteDestination: h.updateSessionWriteDestination,
    updateSessionActiveProject: vi.fn(async () => undefined),
    registerWorktreeRoot: vi.fn(async () => undefined),
  }),
);

import { createProjectMountsSlice } from './index';
import { selectActiveMount, selectWritableMounts } from './selectors';

const SESSION_ID = 'session-1' as SessionId;
const PROJECT_ID = 'project-1' as ProjectId;
const MOUNT_ONE = 'mount-1' as MountId;
const REPO_ROOT = '/repos/goodboy';
const OTHER_PROJECT_ID = 'project-2' as ProjectId;
const OTHER_REPO_ROOT = '/repos/atlas';

type State = Record<string, unknown>;

const makeState = (): State => ({
  sessions: [
    {
      id: SESSION_ID,
      workspaceId: 'workspace-1',
      goal: 'Split the big pull request',
      providerPreference: { defaultProvider: 'claude' },
    },
  ],
  archivedSessions: {},
  projects: [
    {
      id: PROJECT_ID,
      workspaceId: 'workspace-1',
      kind: 'repo',
      name: 'goodboy',
      rootPath: REPO_ROOT,
      baseBranch: 'main',
      overrides: {},
    },
    {
      id: OTHER_PROJECT_ID,
      workspaceId: 'workspace-1',
      kind: 'repo',
      name: 'atlas',
      rootPath: OTHER_REPO_ROOT,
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
  sessionGithub: {},
  sessionProjectPrs: {},
  sessionSelectedPrNumber: {},
  terminalTabs: {},
  recordSessionEvent: vi.fn(async () => undefined),
  saveSetting: vi.fn(async () => undefined),
  reportError: vi.fn(async () => undefined),
  reconcileOrphanWorktrees: vi.fn(async () => undefined),
  refreshSessionPr: vi.fn(async () => undefined),
  refreshSessionMr: vi.fn(async () => undefined),
  refreshSessionBitbucketPr: vi.fn(async () => undefined),
});

const makeSlice = () => {
  const state = makeState();
  const set = vi.fn((updater: Partial<State> | ((current: State) => Partial<State>)) => {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    Object.assign(state, patch);
  });
  const slice = createProjectMountsSlice({ set: set as never, get: (() => state) as never });
  return { state, slice };
};

const seedMount = ({
  id,
  branch,
  worktreePath,
  revision = 0,
  projectId = PROJECT_ID,
}: {
  id: string;
  branch: string;
  worktreePath: string | null;
  revision?: number;
  projectId?: ProjectId;
}): void => {
  h.rows.set(id, {
    id,
    sessionId: SESSION_ID,
    projectId,
    worktreePath,
    lastWorktreePath: worktreePath,
    branch,
    baseBranch: 'main',
    parallelIndex: 1,
    mountName: 'goodboy',
    repoSlug: null,
    isAttached: worktreePath !== null,
    diskState: worktreePath === null ? 'removed' : 'present',
    revision,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  h.rows.clear();
  h.operations.clear();
  h.branchNames = ['ak/base'];
  h.removeWorktreeChecked.mockResolvedValue({ kind: 'removed', path: '' });
  h.inspectWorktree.mockResolvedValue({ kind: 'registered' });
  h.updateSessionWriteDestination.mockResolvedValue(true);
  h.sessionDirExists.mockResolvedValue(true);
  h.worktreeBranchHolder.mockResolvedValue(null);
  h.worktreeStatus.mockResolvedValue({
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
    inProgress: null,
  });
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

const BRANCH_IN_USE = {
  kind: 'branch_in_use',
  message: 'branch ak/taken is already checked out at /repos/api/.goodboy/worktrees/holder',
};

const BRANCH_NOT_FOUND = {
  kind: 'branch_not_found',
  message: 'branch ak/second-half exists neither in this repository nor on origin',
};

describe('project mount lifecycle', () => {
  it('forks the same project twice into two mounts with distinct paths and branches', async () => {
    const { slice, state } = makeSlice();

    const first = await slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID });
    const second = await slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID });

    expect(second.id).not.toBe(first.id);
    expect(second.worktreePath).not.toBe(first.worktreePath);
    expect(second.branch).not.toBe(first.branch);
    expect(state.sessionProjectMounts).toEqual({
      [SESSION_ID]: [
        expect.objectContaining({ mountId: first.id }),
        expect.objectContaining({ mountId: second.id }),
      ],
    });
  });

  it('gives every forked directory a short gb- name that does not carry the mount id', async () => {
    const { slice } = makeSlice();

    const mount = await slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID });

    expect(mount.worktreePath).toMatch(/\/\.goodboy\/worktrees\/gb-[0-9a-z]{6}$/);
    expect(mount.worktreePath).not.toContain(mount.id);
  });

  it('draws a new directory name when the first one is taken by a foreign folder', async () => {
    const { slice } = makeSlice();
    h.sessionDirExists.mockResolvedValueOnce(true).mockResolvedValue(false);
    h.inspectWorktree.mockResolvedValue({ kind: 'foreign-directory' });

    await slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID });

    const probed = h.sessionDirExists.mock.calls.map(([args]) => args.path.split('/').pop());
    const [created] = h.createWorktree.mock.calls[0] ?? [];
    expect(probed).toHaveLength(2);
    expect(created.dirName).toBe(probed[1]);
    expect(created.dirName).not.toBe(probed[0]);
  });

  it('returns the recorded mount when the same request id is retried', async () => {
    const { slice } = makeSlice();

    const first = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      requestId: 'request-1',
    });
    const retried = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      requestId: 'request-1',
    });

    expect(retried.id).toBe(first.id);
    expect(h.createWorktree).toHaveBeenCalledTimes(1);
  });

  it('serializes concurrent forks of the same project', async () => {
    const { slice } = makeSlice();

    const [first, second] = await Promise.all([
      slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID }),
      slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID }),
    ]);

    expect(first.id).not.toBe(second.id);
    expect(first.worktreePath).not.toBe(second.worktreePath);
    expect(h.rows.size).toBe(2);
  });

  it('ignores a recorded result that belongs to another repository', async () => {
    const { slice } = makeSlice();
    h.operations.set(`${SESSION_ID}:request-2`, {
      id: 'operation-1',
      sessionId: SESSION_ID,
      mountId: null,
      requestId: 'request-2',
      kind: 'fork',
      status: 'succeeded',
      expectedRevision: 0,
      input: {},
      result: {
        mountId: 'other-mount',
        worktreePath: '/elsewhere/api',
        branch: 'ak/other',
        repoRoot: '/repos/other',
      },
      errorCode: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    const mount = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      requestId: 'request-2',
    });

    expect(mount.worktreePath).toContain(REPO_ROOT);
    expect(h.createWorktree).toHaveBeenCalledTimes(1);
  });

  it('refuses a fork onto a branch that already exists', async () => {
    const { slice } = makeSlice();
    h.branchNames = ['ak/base', 'ak/taken'];

    await expect(
      slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID, branch: 'ak/taken' }),
    ).rejects.toMatchObject({ code: 'branch-taken' });
    expect(h.createWorktree).not.toHaveBeenCalled();
  });

  it('cuts the branch when the one it was asked to adopt exists nowhere', async () => {
    const { slice } = makeSlice();
    h.branchNames = ['ak/base'];
    h.createWorktree.mockImplementationOnce(async () => {
      throw BRANCH_NOT_FOUND;
    });

    const mount = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      branch: 'ak/second-half',
      adoptExistingBranch: true,
    });

    expect(mount.branch).toBe('ak/second-half');
    expect(h.createWorktree).toHaveBeenCalledTimes(2);
    expect(h.createWorktree.mock.calls[0]?.[0]).toMatchObject({
      existingBranch: 'ak/second-half',
    });
    expect(h.createWorktree.mock.calls[1]?.[0]).not.toHaveProperty('existingBranch');
  });

  it('names the worktree that holds a branch when adoption collides with it', async () => {
    const { slice } = makeSlice();
    h.branchNames = ['ak/base', 'ak/taken'];
    h.createWorktree.mockRejectedValue(BRANCH_IN_USE);

    const failure = await slice
      .forkMount({
        sessionId: SESSION_ID,
        projectId: PROJECT_ID,
        branch: 'ak/taken',
        adoptExistingBranch: true,
      })
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({ code: 'branch-taken', recoverable: true });
    expect((failure as Error).message).toBe(BRANCH_IN_USE.message);
    expect([...h.operations.values()].map((operation) => operation.errorCode)).toContain(
      'branch-taken',
    );
  });

  it('keeps the created directory when the mount row cannot be written', async () => {
    const { slice } = makeSlice();
    const collidingPath = `${REPO_ROOT}/.goodboy/worktrees/foreign`;
    h.rows.set('mount-foreign', {
      id: 'mount-foreign',
      sessionId: 'session-elsewhere',
      projectId: PROJECT_ID,
      worktreePath: collidingPath,
      lastWorktreePath: collidingPath,
      branch: 'ak/foreign',
      baseBranch: 'main',
      parallelIndex: 1,
      mountName: 'goodboy',
      repoSlug: null,
      isAttached: true,
      diskState: 'present',
      revision: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    h.createWorktree.mockResolvedValue({
      worktreePath: collidingPath,
      branchName: 'ak/second',
      slug: 'second',
      reused: false,
    });

    await expect(
      slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID, requestId: 'request-4' }),
    ).rejects.toMatchObject({ code: 'directory-occupied' });
    expect(h.operations.get(`${SESSION_ID}:request-4`)).toMatchObject({ status: 'uncertain' });
  });

  it('refuses a fork that lands in the directory of another mount of this session', async () => {
    const { slice } = makeSlice();
    const first = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      requestId: 'request-3',
    });
    h.createWorktree.mockResolvedValue({
      worktreePath: first.worktreePath,
      branchName: 'ak/second',
      slug: 'second',
      reused: true,
    });

    await expect(
      slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID, requestId: 'request-4' }),
    ).rejects.toMatchObject({ code: 'directory-occupied' });
    expect(h.operations.get(`${SESSION_ID}:request-4`)).toMatchObject({ status: 'failed' });
    expect([...h.rows.values()]).toHaveLength(1);
  });

  it('forks a different branch under a reused request id instead of replaying it', async () => {
    const { slice } = makeSlice();

    const first = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      branch: 'ak/first',
      requestId: 'request-5',
    });
    const second = await slice.forkMount({
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      branch: 'ak/second',
      requestId: 'request-5',
    });

    expect(second.id).not.toBe(first.id);
    expect(second.branch).toBe('ak/second');
  });

  it('stamps the journal with the mount id only once the mount row exists', async () => {
    const { slice } = makeSlice();

    const mount = await slice.forkMount({ sessionId: SESSION_ID, projectId: PROJECT_ID });

    const operation = [...h.operations.values()][0];
    expect(operation).toMatchObject({ status: 'succeeded', mountId: mount.id });
    expect(h.rows.get(mount.id)).toBeDefined();
  });

  it('switches a mount in place and keeps its identity and directory', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });

    const switched = await slice.switchMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      branch: 'ak/second',
    });

    expect(switched.id).toBe('mount-1');
    expect(switched.worktreePath).toBe(`${REPO_ROOT}/wt/first`);
    expect(switched.branch).toBe('ak/second');
    expect(switched.revision).toBe(1);
  });

  it('re-reads the request of a switched mount right away', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });

    await slice.switchMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      branch: 'ak/second',
    });

    const expected = { mountId: 'mount-1', force: true, silent: true };
    expect(state.refreshSessionPr).toHaveBeenCalledWith(SESSION_ID, expected);
    expect(state.refreshSessionMr).toHaveBeenCalledWith(SESSION_ID, expected);
    expect(state.refreshSessionBitbucketPr).toHaveBeenCalledWith(SESSION_ID, expected);
  });

  it('refuses a switch while the head of the mount is unresolved', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    state.mountBranchObservations = {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ONE,
          sessionId: SESSION_ID,
          state: 'detached',
          recordedBranch: 'ak/first',
          observedBranch: null,
          revision: 0,
          observedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    await expect(
      slice.switchMount({
        sessionId: SESSION_ID,
        mountId: MOUNT_ONE,
        branch: 'ak/second',
      }),
    ).rejects.toMatchObject({ code: 'branch-mismatch' });
    expect(h.changeWorktreeBranch).not.toHaveBeenCalled();
  });

  it('keeps the row and the directory when a dirty mount is unmounted', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    h.removeWorktreeChecked.mockResolvedValue({
      kind: 'kept',
      path: `${REPO_ROOT}/wt/first`,
      reasons: ['unstaged-changes'],
    });

    const result = await slice.unmountMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
    });

    expect(result.kept).toBe(true);
    expect(result.reason).toBe('unstaged-changes');
    expect(h.rows.get('mount-1')).toMatchObject({
      worktreePath: `${REPO_ROOT}/wt/first`,
      isAttached: false,
    });
  });

  it('leaves the branch attached and throws the reason when a refused removal keeps the folder', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    const before = h.rows.get('mount-1');
    h.removeWorktreeChecked.mockResolvedValue({
      kind: 'kept',
      path: `${REPO_ROOT}/wt/first`,
      reasons: ['unpushed-commits'],
    });

    await expect(
      slice.unmountMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE, onKeptFolder: 'refuse' }),
    ).rejects.toThrow('The folder stayed: unpushed-commits');

    expect(h.rows.get('mount-1')).toEqual(before);
  });

  it('only detaches when a project uses the folder, also when a kept folder is refused', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    h.removeWorktreeChecked.mockResolvedValue({
      kind: 'kept',
      path: `${REPO_ROOT}/wt/first`,
      reasons: ['used-by-project'],
    });

    const result = await slice.unmountMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      onKeptFolder: 'refuse',
    });

    expect(result).toMatchObject({ kept: true, reason: 'a project uses this folder' });
    expect(h.rows.get('mount-1')).toMatchObject({
      worktreePath: `${REPO_ROOT}/wt/first`,
      isAttached: false,
    });
  });

  it('detaches and removes the folder when a refused removal goes through', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });

    await slice.unmountMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      onKeptFolder: 'refuse',
    });

    expect(h.rows.get('mount-1')).toMatchObject({ worktreePath: null, isAttached: false });
  });

  it('clears the path of a removed mount and drops it from the writable set', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });

    await slice.unmountMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE });

    expect(h.rows.get('mount-1')).toMatchObject({
      worktreePath: null,
      lastWorktreePath: `${REPO_ROOT}/wt/first`,
      diskState: 'removed',
    });
    expect(state.sessionProjectMounts).toEqual({ [SESSION_ID]: [] });
  });

  it('leaves the session without a project when the unmounted destination had siblings elsewhere', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    seedMount({
      id: 'mount-2',
      branch: 'ak/second',
      worktreePath: `${OTHER_REPO_ROOT}/wt/second`,
      projectId: OTHER_PROJECT_ID,
    });
    seedMount({
      id: 'mount-3',
      branch: 'ak/third',
      worktreePath: `${OTHER_REPO_ROOT}/wt/third`,
      projectId: OTHER_PROJECT_ID,
    });
    state['sessionActiveMount'] = { [SESSION_ID]: 'mount-1' };
    state['sessionActiveProject'] = { [SESSION_ID]: PROJECT_ID };

    await slice.unmountMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE });

    expect(h.updateSessionWriteDestination).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, mountId: null }),
    );
    expect((state['sessionActiveMount'] as Record<string, unknown>)[SESSION_ID]).toBeNull();
    expect((state['sessionActiveProject'] as Record<string, unknown>)[SESSION_ID]).toBeUndefined();
  });

  it('recovers the only mount left when the destination is unmounted', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    seedMount({
      id: 'mount-2',
      branch: 'ak/second',
      worktreePath: `${OTHER_REPO_ROOT}/wt/second`,
      projectId: OTHER_PROJECT_ID,
    });
    state['sessionActiveMount'] = { [SESSION_ID]: 'mount-1' };
    state['sessionActiveProject'] = { [SESSION_ID]: PROJECT_ID };

    await slice.unmountMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE });

    expect(h.updateSessionWriteDestination).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, mountId: 'mount-2' }),
    );
    expect((state['sessionActiveMount'] as Record<string, unknown>)[SESSION_ID]).toBe('mount-2');
    expect((state['sessionActiveProject'] as Record<string, unknown>)[SESSION_ID]).toBe(
      OTHER_PROJECT_ID,
    );
  });

  it('keeps the destination in memory when the database refuses to move it', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    seedMount({
      id: 'mount-2',
      branch: 'ak/second',
      worktreePath: `${OTHER_REPO_ROOT}/wt/second`,
      projectId: OTHER_PROJECT_ID,
    });
    state['sessionActiveMount'] = { [SESSION_ID]: 'mount-1' };
    state['sessionActiveProject'] = { [SESSION_ID]: PROJECT_ID };
    h.updateSessionWriteDestination.mockResolvedValue(false);

    await slice.unmountMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE });

    expect((state['sessionActiveMount'] as Record<string, unknown>)[SESSION_ID]).toBe('mount-1');
    expect((state['sessionActiveProject'] as Record<string, unknown>)[SESSION_ID]).toBe(PROJECT_ID);
    expect(
      selectWritableMounts({ state: state as never, sessionId: SESSION_ID }).map(
        (mount) => mount.mountId,
      ),
    ).toEqual(['mount-2']);
    expect(selectActiveMount({ state: state as never, sessionId: SESSION_ID })?.mountId).toBe(
      'mount-2',
    );
  });

  it('recreates a removed worktree from its own branch when attaching', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: null, revision: 2 });
    h.branchNames = ['ak/base', 'ak/first'];
    h.inspectWorktree.mockResolvedValue({ kind: 'missing' });
    h.sessionDirExists.mockResolvedValue(false);

    const attached = await slice.attachMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
    });

    expect(attached.worktreePath).toMatch(/\/\.goodboy\/worktrees\/gb-[0-9a-z]{6}$/);
    expect(attached.isAttached).toBe(true);
    expect(h.createWorktree).toHaveBeenCalledWith(
      expect.objectContaining({ existingBranch: 'ak/first' }),
    );
  });

  it('recreates a removed worktree under the folder name it already had', async () => {
    const { slice } = makeSlice();
    const legacy = `${REPO_ROOT}/.goodboy/worktrees/split-the-big-pull-request-mount-1`;
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: legacy, revision: 2 });
    h.branchNames = ['ak/base', 'ak/first'];
    h.inspectWorktree.mockResolvedValue({ kind: 'missing' });

    const attached = await slice.attachMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
    });

    expect(h.createWorktree).toHaveBeenCalledWith(
      expect.objectContaining({ dirName: 'split-the-big-pull-request-mount-1' }),
    );
    expect(attached.worktreePath).toBe(legacy);
  });

  it('keeps the stored path of a mount that is still on disk', async () => {
    const { slice } = makeSlice();
    const legacy = `${REPO_ROOT}/.goodboy/worktrees/split-the-big-pull-request-mount-1`;
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: legacy, revision: 2 });
    h.inspectWorktree.mockResolvedValue({ kind: 'registered' });

    const attached = await slice.attachMount({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
    });

    expect(h.createWorktree).not.toHaveBeenCalled();
    expect(attached.worktreePath).toBe(legacy);
  });

  it('says the disk is away instead of making the worktree again somewhere else', async () => {
    const { slice } = makeSlice();
    const away = '/Volumes/Fast/worktrees/1a2b3c4d/gb-first1';
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: away, revision: 2 });
    h.branchNames = ['ak/base', 'ak/first'];
    h.inspectWorktree.mockResolvedValue({ kind: 'place-away' });

    const failure = await slice
      .attachMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE })
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({
      code: 'place-away',
      mountId: 'mount-1',
      message: `The disk that holds this worktree isn't connected: ${away}`,
    });
    expect(h.createWorktree).not.toHaveBeenCalled();

    h.inspectWorktree.mockResolvedValue({ kind: 'registered' });
    const attached = await slice.attachMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE });
    expect(attached.worktreePath).toBe(away);
  });

  it('names the holding worktree when attaching hits a branch checked out elsewhere', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: null, revision: 2 });
    h.branchNames = ['ak/base', 'ak/first'];
    h.inspectWorktree.mockResolvedValue({ kind: 'missing' });
    h.createWorktree.mockRejectedValue(BRANCH_IN_USE);

    const failure = await slice
      .attachMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE })
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({ code: 'branch-taken', mountId: 'mount-1' });
    expect((failure as Error).message).toBe(BRANCH_IN_USE.message);
  });

  it('refuses to attach a mount whose branch is gone', async () => {
    const { slice } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: null, revision: 2 });
    h.branchNames = ['ak/base'];
    h.inspectWorktree.mockResolvedValue({ kind: 'missing' });

    await expect(
      slice.attachMount({ sessionId: SESSION_ID, mountId: MOUNT_ONE }),
    ).rejects.toMatchObject({ code: 'branch-missing' });
    expect(h.createWorktree).not.toHaveBeenCalled();
  });
});

describe('branch mismatch recovery', () => {
  const observedMismatch = (state: State): void => {
    state['mountBranchObservations'] = {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ONE,
          sessionId: SESSION_ID,
          state: 'mismatch',
          recordedBranch: 'ak/first',
          observedBranch: 'ak/drifted',
          revision: 0,
          observedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };
  };

  it('adopts the observed branch on the mount that already holds the directory', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    observedMismatch(state);

    const resolved = await slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      resolution: 'adopt-observed',
    });

    expect(resolved.branch).toBe('ak/drifted');
    expect(resolved.worktreePath).toBe(`${REPO_ROOT}/wt/first`);
    expect(h.rows.size).toBe(1);
  });

  it('keeps both branches by recreating the recorded one in its own directory', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    observedMismatch(state);

    await slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      resolution: 'keep-both',
    });

    const branches = [...h.rows.values()].map((row) => row.branch).sort();
    expect(branches).toEqual(['ak/drifted', 'ak/first']);
    expect(h.createWorktree).toHaveBeenCalledWith(
      expect.objectContaining({ existingBranch: 'ak/first' }),
    );
  });

  it('refuses to repair a worktree with a git operation in flight', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    observedMismatch(state);
    h.worktreeStatus.mockResolvedValue({
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 2, changed: 2 },
      inProgress: 'rebase',
    });

    await expect(
      slice.resolveMountBranchMismatch({
        sessionId: SESSION_ID,
        mountId: MOUNT_ONE,
        resolution: 'keep-both',
      }),
    ).rejects.toMatchObject({ code: 'directory-busy' });
    expect(h.changeWorktreeBranch).not.toHaveBeenCalled();
  });

  it('refuses to adopt a branch another mount of the session holds', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    seedMount({ id: 'mount-2', branch: 'ak/drifted', worktreePath: `${REPO_ROOT}/wt/second` });
    observedMismatch(state);
    h.worktreeBranchHolder.mockResolvedValue(`${REPO_ROOT}/wt/second`);

    const failure = await slice
      .resolveMountBranchMismatch({
        sessionId: SESSION_ID,
        mountId: MOUNT_ONE,
        resolution: 'adopt-observed',
      })
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({ code: 'branch-taken' });
    expect((failure as Error).message).not.toContain(REPO_ROOT);
    expect(h.changeWorktreeBranch).not.toHaveBeenCalled();
    expect(state['mountBranchObservations']).toMatchObject({
      [SESSION_ID]: [{ mountId: 'mount-1', state: 'mismatch' }],
    });
  });

  it('clears the note when a recheck reads the recorded branch back', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    observedMismatch(state);
    h.worktreeStatus.mockResolvedValue({
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
      inProgress: null,
      branch: 'ak/first',
    });

    await slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      resolution: 'recheck',
    });

    expect(state['mountBranchObservations']).toEqual({ [SESSION_ID]: [] });
    expect(h.changeWorktreeBranch).not.toHaveBeenCalled();
  });

  it.each([
    { resolution: 'recheck' as const, base: 'develop', expected: 'develop' },
    { resolution: 'adopt-observed' as const, base: 'develop', expected: 'develop' },
    { resolution: 'recheck' as const, base: null, expected: 'main' },
    { resolution: 'adopt-observed' as const, base: null, expected: 'main' },
  ])(
    'reads the status of a $resolution against the mount or project base ($base)',
    async ({ resolution, base, expected }) => {
      const { slice, state } = makeSlice();
      seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
      const row = h.rows.get('mount-1');
      if (row !== undefined) {
        h.rows.set('mount-1', { ...row, baseBranch: base });
      }
      observedMismatch(state);
      h.worktreeStatus.mockClear();

      await slice.resolveMountBranchMismatch({
        sessionId: SESSION_ID,
        mountId: MOUNT_ONE,
        resolution,
      });

      expect(h.worktreeStatus).toHaveBeenCalledWith({
        worktreePath: `${REPO_ROOT}/wt/first`,
        baseBranch: expected,
      });
    },
  );

  it('keeps an unreadable note when a recheck cannot read status', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    observedMismatch(state);
    h.worktreeStatus.mockRejectedValueOnce(new Error('git status failed'));

    await slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      resolution: 'recheck',
    });

    expect(state['mountBranchObservations']).toMatchObject({
      [SESSION_ID]: [{ mountId: 'mount-1', state: 'unavailable', observedBranch: null }],
    });
  });

  it('keeps an unreadable note when a recheck finds no worktree path', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: null });
    observedMismatch(state);

    await slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      resolution: 'recheck',
    });

    expect(state['mountBranchObservations']).toMatchObject({
      [SESSION_ID]: [{ mountId: 'mount-1', state: 'unavailable', observedBranch: null }],
    });
    expect(h.worktreeStatus).not.toHaveBeenCalled();
  });

  it('puts a detached mount back on the branch it was recorded on', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    state['mountBranchObservations'] = {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ONE,
          sessionId: SESSION_ID,
          state: 'detached',
          recordedBranch: 'ak/first',
          observedBranch: null,
          revision: 0,
          observedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    await slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: MOUNT_ONE,
      resolution: 'restore-recorded',
    });

    expect(h.changeWorktreeBranch).toHaveBeenCalledWith(
      expect.objectContaining({ branch: 'ak/first', createNew: false }),
    );
    expect(state['mountBranchObservations']).toEqual({ [SESSION_ID]: [] });
  });

  it('keeps the note when the repair fails', async () => {
    const { slice, state } = makeSlice();
    seedMount({ id: 'mount-1', branch: 'ak/first', worktreePath: `${REPO_ROOT}/wt/first` });
    observedMismatch(state);
    h.changeWorktreeBranch.mockRejectedValueOnce(new Error('git said no'));

    await expect(
      slice.resolveMountBranchMismatch({
        sessionId: SESSION_ID,
        mountId: MOUNT_ONE,
        resolution: 'adopt-observed',
      }),
    ).rejects.toThrow();

    expect(state['mountBranchObservations']).toMatchObject({
      [SESSION_ID]: [{ mountId: 'mount-1', state: 'mismatch', observedBranch: 'ak/drifted' }],
    });
  });
});
