import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ProviderRunId, type SessionId } from '@goodboy/types';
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

const sessionId = brandId<SessionId>({ value: 'session-boats' });
const runId = brandId<ProviderRunId>({ value: 'run-boats' });
const TURN = { runId: 'run-boats', changes: [] };

const read = () =>
  useAppStore.getState().readFolderTurnOfRun({ projectId: kit.project.id, sessionId, runId });

describe('the saved turn of a run', () => {
  it('answers the turn when it is saved', async () => {
    kit.stubInvoke({ overrides: { file_versions_folder_list_turns: [TURN] } });

    expect(await read()).toEqual({ kind: 'saved', turn: TURN });
  });

  it('says unchanged only when nothing is open for the run', async () => {
    kit.stubInvoke({
      overrides: { file_versions_folder_list_turns: [], file_versions_folder_list_staged: [] },
    });

    expect(await read()).toEqual({ kind: 'unchanged' });
  });

  it('never says no changes when they could not be saved or read', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    kit.stubInvoke({
      overrides: {
        file_versions_folder_list_turns: [],
        file_versions_folder_list_staged: [{ runId: 'run-boats' }],
      },
    });
    expect(await read()).toEqual({ kind: 'unsaved' });

    kit.stubInvoke({
      overrides: {
        file_versions_folder_list_turns: () => {
          throw new Error('the disk is gone');
        },
      },
    });
    expect(await read()).toEqual({ kind: 'unsaved' });
    expect(warned).toHaveBeenCalledOnce();
    warned.mockRestore();

    useAppStore.setState({
      folderCaptureFailures: {
        [runId]: { sessionId, folderPaths: [kit.root], message: 'the disk is full' },
      },
    });
    expect(await read()).toEqual({ kind: 'unsaved' });
  });
});
