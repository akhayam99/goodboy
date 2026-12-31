import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importStore, STORE_IMPORT_TIMEOUT_MS, type StoryStore } from '../../storyHarness';
import { createFolderTurnKit } from '../turn/folderLease/testing/createFolderTurnKit';
import { summarizerQueues } from '../turn/turnHelpers';
import { recoverStagedFolderTurns } from './recoverStagedFolderTurns';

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

describe('closing the turns a crash left open', () => {
  it('waits for the sweep, also with zero', async () => {
    const order: Array<string> = [];
    let endSweep: () => void = () => undefined;
    const sweep = new Promise<void>((resolve) => {
      endSweep = resolve;
    });
    kit.stubInvoke({
      overrides: {
        orphans_sweep_wait: async () => {
          await sweep;
          order.push('sweep');
          return null;
        },
        file_versions_folder_list_staged: () => {
          order.push('list');
          return [];
        },
      },
    });

    const recovering = recoverStagedFolderTurns({
      set: useAppStore.setState,
      get: useAppStore.getState,
      nowMs: 10_000_000,
      onFailure: async () => undefined,
    });
    await Promise.resolve();
    expect(order).toEqual([]);
    endSweep();
    await recovering;

    expect(order).toEqual(['sweep', 'list']);
  });
});
