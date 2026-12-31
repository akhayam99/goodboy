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

type PathArgs = Readonly<{ args: Readonly<{ folderPath: string }> }>;

describe('pruning saved versions', () => {
  it('a published project is pruned too', async () => {
    const pruned: Array<string> = [];
    kit.stubInvoke({
      overrides: {
        file_versions_folder_sessions: ['session-gone'],
        file_versions_folder_prune: ({ args }: PathArgs) => {
          pruned.push(args.folderPath);
          return { pruned: [], removedTurns: 0, versionBytes: 0, capBytes: 1024 };
        },
      },
    });
    useAppStore.setState({ projects: [{ ...kit.project, kind: 'repo' }] });

    await useAppStore.getState().pruneFolderVersions({ nowMs: 9_000 });

    expect(pruned).toEqual([kit.root]);
  });
});
