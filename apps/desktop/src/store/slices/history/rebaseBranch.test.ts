// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountId } from '@goodboy/types';
import {
  aProject,
  aSession,
  nextProjectId,
  nextSessionId,
  nextWorkspaceId,
} from '@goodboy/types/testing';

const h = vi.hoisted(() => ({
  release: (): void => undefined,
  readRebasePlan: vi.fn<() => Promise<unknown>>(),
  tryHistoryPlan: vi.fn<() => Promise<unknown>>(),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/history/historyEngine', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readRebasePlan: h.readRebasePlan,
  predictHistoryPlan: vi.fn(async () => null),
  tryHistoryPlan: h.tryHistoryPlan,
}));

import { resetWorktreeStatusCache } from '../../runtime/worktreeStatuses/cache';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const SESSION_ID = nextSessionId();
const PROJECT_ID = nextProjectId();
const WORKSPACE_ID = nextWorkspaceId();
const MOUNT_ID: MountId = JSON.parse(JSON.stringify('mount-rebase'));

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.clearAllMocks();
  await resetStoryStore();
  resetWorktreeStatusCache();
  store.setState({
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    projects: [aProject({ id: PROJECT_ID, workspaceId: WORKSPACE_ID, name: 'ledger-core' })],
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION_ID,
          projectId: PROJECT_ID,
          mountName: 'ledger-core',
          worktreePath: '/w/ledger',
          lastWorktreePath: null,
          repoRoot: '/repos/ledger-core',
          branch: 'fix/ledger-postings',
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
  });
  h.readRebasePlan.mockReturnValue(new Promise(() => undefined));
  h.tryHistoryPlan.mockResolvedValue({ stop: null, head: null, map: [] });
});

describe('rebaseBranch', () => {
  it('runs once for two clicks that race the clean tree check', async () => {
    const gate = new Promise<void>((resolve) => {
      h.release = resolve;
    });
    stubStoryInvoke({
      worktree_status: async () => {
        await gate;
        return {
          branch: 'fix/ledger-postings',
          head: 'head-sha',
          headSubject: null,
          upstream: null,
          upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
          mainDistance: { kind: 'known', ahead: 0, behind: 0 },
          workingTree: {
            kind: 'known',
            staged: 0,
            unstaged: 0,
            untracked: 0,
            unmerged: 0,
            changed: 0,
          },
        };
      },
    });

    void store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    const second = store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    h.release();

    expect(await second).toBe('busy');
    expect(h.readRebasePlan).toHaveBeenCalledTimes(1);
  });

  const cleanTree = {
    branch: 'fix/ledger-postings',
    head: 'head-sha',
    headSubject: null,
    upstream: null,
    upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
    mainDistance: { kind: 'known', ahead: 0, behind: 2 },
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  };

  const emptyPlan = {
    onto: 'new-base',
    ontoRef: 'origin/main',
    mergeBase: 'head-sha',
    head: 'head-sha',
    commits: [],
    behind: 2,
    fetchError: null,
  };

  it('moves a branch with no commits of its own onto the new base', async () => {
    stubStoryInvoke({ worktree_status: async () => cleanTree });
    h.readRebasePlan.mockResolvedValue(emptyPlan);
    h.tryHistoryPlan.mockResolvedValue({
      stop: null,
      head: 'new-base',
      map: [],
      copyPath: null,
      check: { isPassed: true, problems: [], unexpectedFiles: [] },
    });
    const applyHistoryRewrite = vi.fn(async () => 'applied' as const);
    store.setState({ applyHistoryRewrite });

    const outcome = await store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });

    expect(outcome).toBe('rebased');
    expect(h.tryHistoryPlan).toHaveBeenCalledWith(
      expect.objectContaining({ steps: [], base: 'head-sha', head: 'head-sha', onto: 'new-base' }),
    );
    expect(applyHistoryRewrite).toHaveBeenCalledWith(
      expect.objectContaining({ newHead: 'new-base', expectedHead: 'head-sha', map: [] }),
    );
  });

  it('stops with a sentence when the branch changed while the base was read', async () => {
    stubStoryInvoke({ worktree_status: async () => cleanTree });
    let resolvePlan: (value: unknown) => void = () => undefined;
    h.readRebasePlan.mockReturnValue(
      new Promise((resolve) => {
        resolvePlan = resolve;
      }),
    );

    const pending = store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    await vi.waitFor(() => expect(h.readRebasePlan).toHaveBeenCalled());
    store.setState((state) => ({
      sessionProjectMounts: {
        ...state.sessionProjectMounts,
        [SESSION_ID]: (state.sessionProjectMounts[SESSION_ID] ?? []).map((mount) => ({
          ...mount,
          branch: 'feature/other',
        })),
      },
    }));
    resolvePlan(emptyPlan);

    expect(await pending).toBe('stopped');
    const run = store.getState().historyRuns[MOUNT_ID];
    expect(run?.phase).toBe('stopped');
    expect(run?.stop?.message).toContain('Nothing was changed');
  });

  it('leaves a newer run alone when it took over during the fetch', async () => {
    stubStoryInvoke({ worktree_status: async () => cleanTree });
    let resolvePlan: (value: unknown) => void = () => undefined;
    h.readRebasePlan.mockReturnValue(
      new Promise((resolve) => {
        resolvePlan = resolve;
      }),
    );

    const pending = store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    await vi.waitFor(() => expect(h.readRebasePlan).toHaveBeenCalled());
    store.setState((state) => ({
      historyRuns: {
        ...state.historyRuns,
        [MOUNT_ID]: { ...state.historyRuns[MOUNT_ID]!, phase: 'applying' as const },
      },
    }));
    resolvePlan(emptyPlan);

    expect(await pending).toBe('stopped');
    expect(store.getState().historyRuns[MOUNT_ID]?.phase).toBe('applying');
  });

  it('leaves a newer run on the mount alone when an old fetch answers late', async () => {
    stubStoryInvoke({ worktree_status: async () => cleanTree });
    const resolvers: Array<(value: unknown) => void> = [];
    h.readRebasePlan.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        }),
    );

    let tick = 1_000;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => {
      tick += 10;
      return tick;
    });
    const first = store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    await vi.waitFor(() => expect(resolvers).toHaveLength(1));
    store.getState().dismissHistoryRun({ sessionId: SESSION_ID, mountId: MOUNT_ID });
    const second = store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    await vi.waitFor(() => expect(resolvers).toHaveLength(2));
    store.setState((state) => ({
      sessionProjectMounts: {
        ...state.sessionProjectMounts,
        [SESSION_ID]: (state.sessionProjectMounts[SESSION_ID] ?? []).map((mount) => ({
          ...mount,
          branch: 'feature/other',
        })),
      },
    }));
    resolvers[0]?.(emptyPlan);

    expect(await first).toBe('stopped');
    const run = store.getState().historyRuns[MOUNT_ID];
    expect(run?.phase).toBe('predicting');
    expect(run?.stop).toBeNull();
    resolvers[1]?.(emptyPlan);
    await second;
    clock.mockRestore();
  });

  it('keeps going when its own run was patched while the base was read', async () => {
    stubStoryInvoke({ worktree_status: async () => cleanTree });
    let resolvePlan: (value: unknown) => void = () => undefined;
    h.readRebasePlan.mockReturnValue(
      new Promise((resolve) => {
        resolvePlan = resolve;
      }),
    );
    h.tryHistoryPlan.mockResolvedValue({
      stop: null,
      head: 'new-base',
      map: [],
      copyPath: null,
      check: { isPassed: true, problems: [], unexpectedFiles: [] },
    });
    store.setState({ applyHistoryRewrite: vi.fn(async () => 'applied' as const) });

    const pending = store
      .getState()
      .rebaseBranch({ sessionId: SESSION_ID, mountId: MOUNT_ID, ontoBranch: undefined });
    await vi.waitFor(() => expect(h.readRebasePlan).toHaveBeenCalled());
    store.setState((state) => ({
      historyRuns: {
        ...state.historyRuns,
        [MOUNT_ID]: { ...state.historyRuns[MOUNT_ID]!, commitCount: 3 },
      },
    }));
    resolvePlan(emptyPlan);

    expect(await pending).toBe('rebased');
  });
});
