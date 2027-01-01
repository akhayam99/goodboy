import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importStore, STORE_IMPORT_TIMEOUT_MS, type StoryStore } from '../../storyHarness';
import { createFolderTurnKit } from '../turn/folderLease/testing/createFolderTurnKit';
import { summarizerQueues } from '../turn/turnHelpers';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);

let useAppStore: StoryStore;
let kit: ReturnType<typeof createFolderTurnKit>;

beforeAll(async () => {
  useAppStore = await importStore();
  kit = createFolderTurnKit({ useAppStore });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await kit.reset();
});

afterEach(async () => {
  vi.useRealTimers();
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

type RestoreArgs = Readonly<{ args: Readonly<{ runId: string; restoreRunId: string }> }>;

const restores: Array<Readonly<{ runId: string; holder: string | undefined }>> = [];

const stubRestore = () => {
  restores.length = 0;
  kit.stubInvoke({
    overrides: {
      file_versions_folder_list_turns: [],
      file_versions_folder_restore: ({ args }: RestoreArgs) => {
        restores.push({ runId: args.runId, holder: kit.holders.get(kit.root) });
        return { status: 'restored', changedSince: [], turn: null, kept: [], leftBehindLinks: [] };
      },
    },
  });
};

describe('undo in a folder', () => {
  it('refuses while an agent writes', async () => {
    const agent = await kit.startAgent();
    stubRestore();
    kit.holders.set(kit.root, agent.agentId);

    await expect(
      useAppStore.getState().restoreFolderChange({
        sessionId: agent.sessionId,
        folderPath: kit.root,
        runId: 'run-boats',
        isForced: false,
      }),
    ).rejects.toThrow(
      'Build a page that lists our boats is writing in harborline. Undo once that turn ends.',
    );

    expect(restores).toEqual([]);
    expect(kit.holders.get(kit.root)).toBe(agent.agentId);
  });

  it('undo restore brings all back', async () => {
    const agent = await kit.startAgent();
    stubRestore();

    await useAppStore.getState().restoreFolderChange({
      sessionId: agent.sessionId,
      folderPath: kit.root,
      runId: 'run-boats',
      isForced: false,
    });
    await useAppStore.getState().undoFolderRestore({
      sessionId: agent.sessionId,
      folderPath: kit.root,
      restoreRunId: 'restore-boats',
      isForced: false,
    });

    expect(restores.map(({ runId }) => runId)).toEqual(['run-boats', 'restore-boats']);
    expect(restores.every(({ holder }) => holder?.startsWith('undo:') === true)).toBe(true);
    expect(kit.holders.size).toBe(0);
  });

  it('frees the folder when the undo fails', async () => {
    const agent = await kit.startAgent();
    kit.stubInvoke({
      overrides: {
        file_versions_folder_list_turns: [],
        file_versions_folder_restore: () => {
          throw new Error('stored copy not found');
        },
      },
    });

    await expect(
      useAppStore.getState().restoreFolderChange({
        sessionId: agent.sessionId,
        folderPath: kit.root,
        runId: 'run-boats',
        isForced: false,
      }),
    ).rejects.toThrow('stored copy not found');

    expect(kit.holders.size).toBe(0);
  });
});
