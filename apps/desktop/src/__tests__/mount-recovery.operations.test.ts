// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountId, MountOperation, ProjectId, SessionId, SessionMount } from '@goodboy/types';

const h = vi.hoisted(() => ({
  mounts: new Map<string, SessionMount>(),
  operations: new Map<string, MountOperation>(),
  inspection: { kind: 'registered', path: '/worktree', isMain: false } as Record<string, unknown>,
}));

vi.mock('../shared/lib/db', () => ({ tauriDatabase: {} }));
vi.mock('../features/worktree/worktree', () => ({
  carryIntoWorktree: vi.fn(async () => []),
  worktreeSetupProposal: vi.fn(async () => null),
  inspectWorktree: vi.fn(async () => h.inspection),
  sessionDirExists: vi.fn(async () => false),
  worktreeStatus: vi.fn(async () => ({
    workingTree: {
      kind: 'known',
      staged: 0,
      unstaged: 0,
      untracked: 0,
      unmerged: 0,
      changed: 0,
    },
    inProgress: null,
  })),
  worktreeBranchHolder: vi.fn(async () => null),
  changeWorktreeBranch: vi.fn(async () => ({ adopted: false })),
  invalidateLocalBranchesCache: vi.fn(),
  listBranchNames: vi.fn(async () => ['feature/one', 'feature/raw-checkout']),
  createWorktree: vi.fn(
    async ({
      parentDir,
      dirName,
      existingBranch,
      branchPrefix,
      slug,
    }: {
      readonly parentDir: string;
      readonly dirName: string;
      readonly existingBranch?: string;
      readonly branchPrefix: string;
      readonly slug: string;
    }) => ({
      worktreePath: `${parentDir}/${dirName}`,
      branchName: existingBranch ?? `${branchPrefix}/${slug}`,
      slug,
      reused: false,
    }),
  ),
}));
vi.mock('@goodboy/db', async () =>
  (await import('../test/dbMock')).createDbMock({
    getProjectValue: vi.fn(async () => null),
    registerWorktreeRoot: vi.fn(async () => undefined),
    listSessionMounts: vi.fn(async () => [...h.mounts.values()]),
    deleteSessionMount: vi.fn(async ({ mountId }: { readonly mountId: MountId }) =>
      h.mounts.delete(mountId),
    ),
    listMountOperations: vi.fn(async () => [...h.operations.values()]),
    listMountPullRequestLinks: vi.fn(async () => []),
    getMountOperation: vi.fn(
      async ({ requestId }: { readonly requestId: string }) => h.operations.get(requestId) ?? null,
    ),
    insertSessionMount: vi.fn(async ({ mount }: { readonly mount: SessionMount }) => {
      h.mounts.set(mount.id, mount);
    }),
    updateSessionMountLifecycle: vi.fn(
      async ({
        mountId,
        worktreePath,
        isAttached,
        diskState,
        expectedRevision,
      }: {
        readonly mountId: MountId;
        readonly worktreePath: string | null;
        readonly isAttached: boolean;
        readonly diskState: SessionMount['diskState'];
        readonly expectedRevision: number;
      }) => {
        const mount = h.mounts.get(mountId);
        if (mount === undefined || mount.revision !== expectedRevision) {
          return false;
        }
        h.mounts.set(mountId, {
          ...mount,
          worktreePath,
          lastWorktreePath: worktreePath ?? mount.worktreePath ?? mount.lastWorktreePath,
          isAttached,
          diskState,
          revision: mount.revision + 1,
        });
        return true;
      },
    ),
    updateSessionMountBranch: vi.fn(
      async ({
        mountId,
        branch,
        expectedRevision,
      }: {
        readonly mountId: MountId;
        readonly branch: string;
        readonly expectedRevision: number;
      }) => {
        const mount = h.mounts.get(mountId);
        if (mount === undefined || mount.revision !== expectedRevision) {
          return false;
        }
        h.mounts.set(mountId, { ...mount, branch, revision: mount.revision + 1 });
        return true;
      },
    ),
    upsertMountOperation: vi.fn(async ({ operation }: { readonly operation: MountOperation }) => {
      h.operations.set(operation.requestId, operation);
    }),
  }),
);

import { recoverMountOperations } from '../store/slices/project-mounts/recoverMountOperations';
import { createProjectMountsSlice } from '../store/slices/project-mounts';
import { recordMountBranchObservation } from '../store/slices/project-mounts/mountBranchObservations';
import { loadSessionMounts } from '../store/slices/project-mounts/loadSessionMounts';
import { verifyAvailableWorktrees } from '../store/slices/project-mounts/verifyAvailableWorktrees';
import { withRepositoryAndMountLock } from '../store/slices/project-mounts/mountLocks';

const SESSION_ID = 'session-recovery' as SessionId;
const PROJECT_ID = 'project-recovery' as ProjectId;
const NOW = '2026-09-08T10:00:00.000Z' as SessionMount['createdAt'];

const mountFixture = ({
  id = 'mount-one',
  path = '/repo/.goodboy/worktrees/mount-one' as string | null,
  revision = 0,
}: {
  readonly id?: string;
  readonly path?: string | null;
  readonly revision?: number;
} = {}): SessionMount => ({
  id: id as MountId,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  worktreePath: path,
  lastWorktreePath: path,
  branch: 'feature/one',
  baseBranch: 'main',
  parallelIndex: 1,
  mountName: 'API',
  repoSlug: 'acme/api',
  isAttached: path !== null,
  diskState: path === null ? 'removed' : 'present',
  revision,
  createdAt: NOW,
  updatedAt: NOW,
});

const operationFixture = ({
  kind,
  status = 'uncertain',
  result,
}: {
  readonly kind: MountOperation['kind'];
  readonly status?: MountOperation['status'];
  readonly result: unknown | null;
}): MountOperation => ({
  id: `operation-${kind}`,
  sessionId: SESSION_ID,
  mountId: 'mount-one' as MountId,
  requestId: `request-${kind}`,
  kind,
  status,
  expectedRevision: 0,
  input: {
    projectId: PROJECT_ID,
    repoRoot: '/repo',
    worktreePath: '/repo/.goodboy/worktrees/mount-one',
  },
  result,
  errorCode: 'unknown-state',
  createdAt: NOW,
  updatedAt: NOW,
});

const removalFixture = ({
  finish,
  keepDirectory = false,
  status = 'running',
}: {
  readonly finish: 'clear-path' | 'drop-row';
  readonly keepDirectory?: boolean;
  readonly status?: MountOperation['status'];
}): MountOperation => ({
  ...operationFixture({ kind: 'remove', status, result: null }),
  input: {
    mountId: 'mount-one',
    repoRoot: '/repo',
    worktreePath: '/repo/.goodboy/worktrees/mount-one',
    keepDirectory,
    finish,
  },
});

type State = Record<string, unknown>;

const makeState = (): State => ({
  projects: [
    {
      id: PROJECT_ID,
      workspaceId: 'workspace-recovery',
      name: 'API',
      rootPath: '/repo',
      kind: 'repo',
      baseBranch: 'main',
      overrides: {},
    },
  ],
  sessions: [
    {
      id: SESSION_ID,
      workspaceId: 'workspace-recovery',
      goal: 'Split ENG-3240',
      providerPreference: { defaultProvider: 'claude' },
    },
  ],
  workspaceOverrides: {},
  sessionExternalTasks: {},
  sessionMounts: {},
  sessionProjectMounts: {},
  sessionActiveMount: {},
  sessionActiveProject: {},
  sessionBranches: {},
  sessionWorktrees: {},
  mountBranchObservations: {},
  mountCleanupProposals: {},
  mountGithub: {},
  mountSelectedPr: {},
  mountRequests: {},
  mountSelectedBitbucketPr: {},
  recordSessionEvent: vi.fn(async () => undefined),
  refreshSessionPr: vi.fn(async () => undefined),
  refreshSessionMr: vi.fn(async () => undefined),
  refreshSessionBitbucketPr: vi.fn(async () => undefined),
});

const recovery = () => {
  const state = makeState();
  const set = (updater: Partial<State> | ((current: State) => Partial<State>)) => {
    Object.assign(state, typeof updater === 'function' ? updater(state) : updater);
  };
  return recoverMountOperations(set as never, (() => state) as never);
};

beforeEach(() => {
  h.mounts.clear();
  h.operations.clear();
  h.inspection = { kind: 'registered', path: '/worktree', isMain: false };
});

describe('interrupted mount recovery', () => {
  it('finalizes a fork whose worktree exists and makes retry a no-op', async () => {
    h.operations.set(
      'request-fork',
      operationFixture({
        kind: 'fork',
        result: {
          mountId: 'mount-one',
          worktreePath: '/repo/.goodboy/worktrees/mount-one',
          branch: 'feature/one',
          repoRoot: '/repo',
        },
      }),
    );
    const runRecovery = recovery();

    const first = await runRecovery({ sessionId: SESSION_ID });
    const second = await runRecovery({ sessionId: SESSION_ID });

    expect(first).toBe(1);
    expect(second).toBe(0);
    expect([...h.mounts.keys()]).toEqual(['mount-one']);
    expect(h.operations.get('request-fork')).toMatchObject({
      status: 'succeeded',
      result: { mountId: 'mount-one', branch: 'feature/one' },
    });
  });

  it('finalizes an unmount after the directory disappeared but before the row changed', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-unmount', operationFixture({ kind: 'unmount', result: null }));
    h.inspection = { kind: 'missing', path: '/repo/.goodboy/worktrees/mount-one' };

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(1);
    expect(h.mounts.get('mount-one')).toMatchObject({
      worktreePath: null,
      lastWorktreePath: '/repo/.goodboy/worktrees/mount-one',
      isAttached: false,
      diskState: 'removed',
    });
    expect(h.operations.get('request-unmount')?.status).toBe('succeeded');
  });

  it('leaves an approval-gated cleanup proposal pending across restart', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set(
      'request-remove',
      operationFixture({ kind: 'remove', status: 'pending', result: null }),
    );

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(0);
    expect(h.operations.get('request-remove')?.status).toBe('pending');
  });

  it('finishes a clear-path removal that crashed between the disk and the row', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'clear-path' }));
    h.inspection = { kind: 'missing', path: '/repo/.goodboy/worktrees/mount-one' };

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(1);
    expect(h.mounts.get('mount-one')).toMatchObject({
      worktreePath: null,
      isAttached: false,
      diskState: 'removed',
    });
    expect(h.operations.get('request-remove')?.status).toBe('succeeded');
  });

  it('closes a removal as failed and keeps the directory when the worktree is still registered', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'clear-path' }));

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(1);
    expect(h.mounts.get('mount-one')).toMatchObject({
      worktreePath: '/repo/.goodboy/worktrees/mount-one',
      isAttached: true,
      revision: 0,
    });
    expect(h.operations.get('request-remove')).toMatchObject({
      status: 'failed',
      errorCode: 'cleanup-failed',
    });
  });

  it('finishes a detach that crashed between the disk and the row delete', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'drop-row' }));
    h.operations.set('cleanup:merge_cleanup:mount-one:feature/one', {
      ...operationFixture({ kind: 'remove', status: 'pending', result: null }),
      id: 'operation-proposal',
      requestId: 'cleanup:merge_cleanup:mount-one:feature/one',
      input: {
        worktreePath: '/repo/.goodboy/worktrees/mount-one',
        repoRoot: '/repo',
        branch: 'feature/one',
      },
    });
    h.inspection = { kind: 'missing', path: '/repo/.goodboy/worktrees/mount-one' };

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(1);
    expect(h.mounts.has('mount-one')).toBe(false);
    expect(h.operations.get('request-remove')).toMatchObject({
      status: 'succeeded',
      mountId: null,
    });
    expect(h.operations.get('cleanup:merge_cleanup:mount-one:feature/one')).toMatchObject({
      status: 'succeeded',
      result: expect.objectContaining({ outcome: 'removed' }),
    });
  });

  it('drops the row of a detach that meant to keep its registered directory', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'drop-row', keepDirectory: true }));

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(1);
    expect(h.mounts.has('mount-one')).toBe(false);
    expect(h.operations.get('request-remove')?.status).toBe('succeeded');
  });

  it('never removes a registered directory a detach was asked to delete', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'drop-row' }));

    await recovery()({ sessionId: SESSION_ID });

    expect(h.mounts.get('mount-one')).toMatchObject({ isAttached: true, revision: 0 });
    expect(h.operations.get('request-remove')?.status).toBe('failed');
  });

  it('waits for an operation holding the repository lock and skips it once settled', async () => {
    h.mounts.set('mount-one', mountFixture());
    const inFlight = operationFixture({ kind: 'unmount', status: 'running', result: null });
    h.operations.set('request-unmount', inFlight);
    h.inspection = { kind: 'missing', path: '/repo/.goodboy/worktrees/mount-one' };
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const holder = withRepositoryAndMountLock({
      repoRoot: '/repo',
      mountKey: `${SESSION_ID}:mount-one`,
      run: async () => {
        await held;
        h.operations.set('request-unmount', { ...inFlight, status: 'succeeded' });
      },
    });

    const recovering = recovery()({ sessionId: SESSION_ID });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(h.operations.get('request-unmount')?.status).toBe('running');
    release();
    await holder;
    const settled = await recovering;

    expect(settled).toBe(0);
    expect(h.operations.get('request-unmount')?.status).toBe('succeeded');
    expect(h.mounts.get('mount-one')?.diskState).not.toBe('removed');
  });

  it('keeps a removal uncertain while its repository cannot be read', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'clear-path' }));
    h.inspection = {
      kind: 'repository-unavailable',
      path: '/repo/.goodboy/worktrees/mount-one',
    };

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(0);
    expect(h.operations.get('request-remove')).toMatchObject({
      status: 'uncertain',
      errorCode: 'repository-unavailable',
    });
    expect(h.mounts.get('mount-one')?.revision).toBe(0);
  });

  it('keeps a removal uncertain while the disk of the worktree is away', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.operations.set('request-remove', removalFixture({ finish: 'clear-path' }));
    h.inspection = { kind: 'place-away', path: '/Volumes/Fast/worktrees/1a2b3c4d/mount-one' };

    const settled = await recovery()({ sessionId: SESSION_ID });

    expect(settled).toBe(0);
    expect(h.operations.get('request-remove')).toMatchObject({
      status: 'uncertain',
      errorCode: 'place-away',
    });
    expect(h.mounts.get('mount-one')?.revision).toBe(0);
  });

  const verifyOne = async ({ mount }: { readonly mount: ReturnType<typeof mountFixture> }) =>
    verifyAvailableWorktrees({
      sessionId: SESSION_ID,
      candidates: [
        {
          id: mount.id,
          projectId: PROJECT_ID,
          worktreePath: mount.worktreePath ?? '',
          revision: mount.revision,
        },
      ],
      projects: makeState()['projects'] as never,
    });

  it('marks a nonexistent seeded path unavailable before hydration or restoration projects it', async () => {
    const mount = mountFixture();
    h.mounts.set('mount-one', mount);
    h.inspection = { kind: 'missing', path: mount.worktreePath };

    const { available, missing } = await verifyOne({ mount });

    expect(available).toEqual([]);
    expect(missing).toEqual(['mount-one']);
    expect(h.mounts.get('mount-one')).toMatchObject({
      worktreePath: null,
      isAttached: false,
      diskState: 'missing',
    });
  });

  it('keeps the path of a mount whose disk is away and does not run in it', async () => {
    const mount = mountFixture();
    h.mounts.set('mount-one', mount);
    h.inspection = { kind: 'place-away', path: mount.worktreePath };

    const { available, missing } = await verifyOne({ mount });

    expect(available).toEqual([]);
    expect(missing).toEqual([]);
    expect(h.mounts.get('mount-one')?.worktreePath).toBe(mount.worktreePath);
  });

  it('does not expose a mount as runnable while its repository cannot be inspected', async () => {
    h.mounts.set('mount-one', mountFixture());
    h.inspection = {
      kind: 'repository-unavailable',
      path: '/repo/.goodboy/worktrees/mount-one',
    };
    const state = makeState();
    const set = (updater: Partial<State> | ((current: State) => Partial<State>)) => {
      Object.assign(state, typeof updater === 'function' ? updater(state) : updater);
    };

    const views = await loadSessionMounts(
      set as never,
      (() => state) as never,
    )({
      sessionId: SESSION_ID,
    });

    expect(views[0]).toMatchObject({ isAttached: false, diskState: 'unchecked' });
    expect(state['sessionProjectMounts']).toEqual({ [SESSION_ID]: [] });
  });
});

describe('raw checkout recovery', () => {
  const makeMountSlice = () => {
    const state = makeState();
    const set = (updater: Partial<State> | ((current: State) => Partial<State>)) => {
      Object.assign(state, typeof updater === 'function' ? updater(state) : updater);
    };
    const slice = createProjectMountsSlice({ set: set as never, get: (() => state) as never });
    return { state, set, slice };
  };

  const observeRawCheckout = ({ state, set }: ReturnType<typeof makeMountSlice>) => {
    recordMountBranchObservation({
      set: set as never,
      sessionId: SESSION_ID,
      mountId: 'mount-one' as MountId,
      recordedBranch: 'feature/one',
      observedBranch: 'feature/raw-checkout',
      worktreePath: '/repo/.goodboy/worktrees/mount-one',
      revision: 0,
    });
    return state;
  };

  it('records unexpected HEAD without changing persisted branch ownership', () => {
    h.mounts.set('mount-one', mountFixture());
    const fixture = makeMountSlice();

    const state = observeRawCheckout(fixture);

    expect(h.mounts.get('mount-one')?.branch).toBe('feature/one');
    expect(state['mountBranchObservations']).toMatchObject({
      [SESSION_ID]: [{ state: 'mismatch', observedBranch: 'feature/raw-checkout' }],
    });
  });

  it('adopts a raw checkout in place when the declared intent is switch', async () => {
    h.mounts.set('mount-one', mountFixture());
    const fixture = makeMountSlice();
    observeRawCheckout(fixture);

    const resolved = await fixture.slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: 'mount-one' as MountId,
      resolution: 'adopt-observed',
    });

    expect(resolved).toMatchObject({
      id: 'mount-one',
      branch: 'feature/raw-checkout',
      worktreePath: '/repo/.goodboy/worktrees/mount-one',
    });
    expect(h.mounts.size).toBe(1);
  });

  it('restores the recorded branch beside the raw checkout when the intent is fork', async () => {
    h.mounts.set('mount-one', mountFixture());
    const fixture = makeMountSlice();
    observeRawCheckout(fixture);

    await fixture.slice.resolveMountBranchMismatch({
      sessionId: SESSION_ID,
      mountId: 'mount-one' as MountId,
      resolution: 'keep-both',
    });

    expect([...h.mounts.values()].map((mount) => mount.branch).sort()).toEqual([
      'feature/one',
      'feature/raw-checkout',
    ]);
    expect(new Set([...h.mounts.values()].map((mount) => mount.worktreePath)).size).toBe(2);
  });
});
