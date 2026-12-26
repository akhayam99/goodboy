// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const order: Array<string> = [];

const {
  removeWorktreeChecked,
  worktreeWriterStatus,
  listSessionMounts,
  purgeSessionForDelete,
  detachSessionMounts,
  cancelTurn,
  listLiveRunIds,
} = vi.hoisted(() => ({
  removeWorktreeChecked: vi.fn(
    async ({ worktreePath }: { worktreePath: string }) =>
      ({ kind: 'removed', path: worktreePath }) as {
        kind: string;
        path: string;
        reasons?: ReadonlyArray<string>;
      },
  ),
  worktreeWriterStatus: vi.fn(async ({ path }: { path: string }) => ({
    path,
    holder: null,
    token: null,
    runId: null,
    isGranted: false,
    hasExited: false,
    waiting: [],
  })),
  listSessionMounts: vi.fn(async () => [
    {
      id: 'mount-1',
      sessionId: 'sess-1',
      projectId: 'project-1',
      worktreePath: '/repo/.goodboy/worktrees/gb-ghost',
      lastWorktreePath: '/repo/.goodboy/worktrees/gb-ghost',
      branch: 'gb/ghost',
      baseBranch: null,
      parallelIndex: 0,
      mountName: 'repo',
      repoSlug: null,
      isAttached: true,
      diskState: 'present',
      revision: 2,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ]),
  purgeSessionForDelete: vi.fn(async () => undefined),
  detachSessionMounts: vi.fn(
    async (_params: {
      sessionId: string;
      detached: ReadonlyArray<Record<string, unknown>>;
      retained: ReadonlyArray<Record<string, unknown>>;
    }): Promise<void> => undefined,
  ),
  cancelTurn: vi.fn(async () => undefined),
  listLiveRunIds: vi.fn(async () => new Set<string>()),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    listSessionMounts,
    purgeSessionForDelete,
    detachSessionMounts,
    listAgentsForSessions: async () => new Map(),
    listOpenQuestionsForSession: async () => [],
    listAutoTreesOfSession: async () => [],
  }),
);
vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));
vi.mock('../../../features/worktree/worktree', () => ({
  removeWorktreeChecked,
  worktreeWriterStatus,
  removeSessionDirectory: vi.fn(async () => undefined),
  tidyRepoGoodboyDir: vi.fn(async () => undefined),
  scratchDirRemove: vi.fn(async () => undefined),
}));
vi.mock('../../../features/chat/turn', () => ({ cancelTurn, listLiveRunIds }));

import { brandId, type SessionId } from '@goodboy/types';
import { deleteTask } from './deleteTask';

const SESSION_ID = brandId<SessionId>({ value: 'sess-1' });

const makeStore = (state: { kind: string; runId?: string } = { kind: 'idle' }) => ({
  sessions: [{ id: 'sess-1', workspaceId: 'ws-1', goal: 'ship it', state }],
  archivedSessions: {},
  workspaces: [{ id: 'ws-1' }],
  projects: [
    { id: 'project-1', workspaceId: 'ws-1', rootPath: '/repo', kind: 'repo', name: 'repo' },
  ],
  terminalTabs: {},
  sessionBranches: { 'sess-1': 'gb/ghost' },
  sessionPhaseRuns: {},
  agentTurnState: {},
  closeSessionTerminals: vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    order.push('terminals closed');
  }),
  closeBrowserSessionTabs: vi.fn(async () => {
    order.push('browser tabs closed');
  }),
  evictSession: vi.fn(),
  emitNotification: vi.fn(async () => undefined),
  reconcileOrphanWorktrees: vi.fn(async () => undefined),
  loadDormantSpend: vi.fn(async () => undefined),
});

beforeEach(() => {
  order.length = 0;
  vi.clearAllMocks();
  listLiveRunIds.mockResolvedValue(new Set<string>());
  removeWorktreeChecked.mockImplementation(async ({ worktreePath }: { worktreePath: string }) => {
    order.push('worktree removed');
    return { kind: 'removed', path: worktreePath };
  });
});

describe('deleting a session', () => {
  it('waits for the terminals to die before touching the folder, then drops its dock', async () => {
    const store = makeStore();
    const set = vi.fn();
    const browser = { kind: 'browser', sessionId: SESSION_ID, payload: null };
    const terminal = { kind: 'terminal', sessionId: null, payload: { terminalId: 'ws-1::t1' } };

    await deleteTask(set, (() => store) as never)(SESSION_ID);
    const update = set.mock.calls.at(-1)?.[0] as (state: object) => Record<string, unknown>;

    expect(update({ ...store, drawer: browser, drawerBack: null })).toMatchObject({
      drawer: null,
      drawerBack: null,
    });
    expect(update({ ...store, drawer: terminal, drawerBack: browser })).toMatchObject({
      drawer: terminal,
      drawerBack: null,
    });
    expect(order).toEqual(['terminals closed', 'browser tabs closed', 'worktree removed']);
    expect(store.closeBrowserSessionTabs).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      end: 'deleted',
    });
    expect(detachSessionMounts).toHaveBeenCalledWith({
      db: {},
      sessionId: SESSION_ID,
      detached: [{ mountId: 'mount-1', diskState: 'removed' }],
      retained: [],
    });
    expect(purgeSessionForDelete).toHaveBeenCalledWith({ db: {}, id: SESSION_ID });
  });

  it('retains the directory it could not remove and reports it', async () => {
    const store = makeStore();
    removeWorktreeChecked.mockResolvedValue({
      kind: 'kept',
      path: '/repo/.goodboy/worktrees/gb-ghost',
      reasons: ['untracked-files'],
    });

    await deleteTask(vi.fn(), (() => store) as never)(SESSION_ID);

    const call = detachSessionMounts.mock.calls[0]?.[0];
    expect(call?.detached).toEqual([{ mountId: 'mount-1', diskState: 'present' }]);
    expect(call?.retained).toEqual([
      expect.objectContaining({
        worktreePath: '/repo/.goodboy/worktrees/gb-ghost',
        branch: 'gb/ghost',
        reason: 'session_delete',
      }),
    ]);
    expect(store.emitNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'error',
        severity: 'warning',
        title: "Couldn't remove 1 session paths",
        body: expect.stringContaining('untracked-files'),
      }),
    );
  });

  it('touches nothing when the running agent refuses to stop', async () => {
    const store = makeStore({ kind: 'running', runId: 'run-1' });
    listLiveRunIds.mockResolvedValue(new Set(['run-1']));

    await expect(deleteTask(vi.fn(), (() => store) as never)(SESSION_ID)).rejects.toThrow(
      "An agent didn't stop",
    );

    expect(cancelTurn).toHaveBeenCalledWith('run-1');
    expect(order).toEqual([]);
    expect(removeWorktreeChecked).not.toHaveBeenCalled();
    expect(detachSessionMounts).not.toHaveBeenCalled();
    expect(purgeSessionForDelete).not.toHaveBeenCalled();
  });

  it('stops before marking the session deleted when the mount detach fails', async () => {
    const store = makeStore();
    detachSessionMounts.mockRejectedValueOnce(new Error('database is locked'));

    await expect(deleteTask(vi.fn(), (() => store) as never)(SESSION_ID)).rejects.toThrow(
      'database is locked',
    );
    expect(purgeSessionForDelete).not.toHaveBeenCalled();
  });
});
