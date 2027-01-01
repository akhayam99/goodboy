// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ProviderRunId, type SessionId } from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import type { FolderTurnManifest } from '../../../features/file-versions/fileVersions';
import { testTurn } from '../../../features/file-versions/testing/testTurn';
import { finalizeFolderCapture } from './finalizeFolderCapture';

const CARDS = 50;

let useAppStore: StoryStore;
let sessionId: SessionId;

type Answer = {
  readonly resolve: (turns: ReadonlyArray<FolderTurnManifest>) => void;
  readonly reject: (error: Error) => void;
};

const answers: Array<Answer> = [];

const readFolderTurns = vi.fn(
  () =>
    new Promise<ReadonlyArray<FolderTurnManifest>>((resolve, reject) => {
      answers.push({ resolve, reject });
    }),
);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  answers.length = 0;
  readFolderTurns.mockClear();
  stubStoryInvoke({ file_versions_folder_list_turns: readFolderTurns });
  const project = aProject({ name: 'ledger-core' });
  const session = aSession({ workspaceId: project.workspaceId });
  sessionId = session.id;
  useAppStore.setState({ projects: [project], sessions: [session], sessionFolderTurns: {} });
});

const load = (params: { readonly isForced?: boolean } = {}): Promise<void> =>
  useAppStore.getState().loadSessionFolderTurns({ sessionId, ...params });

describe('the turns of a folder, asked for by every reply of a chat', () => {
  it('reads the folder once for all of them', async () => {
    const asked = Array.from({ length: CARDS }, () => load());
    answers[0]?.resolve([]);
    await Promise.all(asked);

    expect(readFolderTurns).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().sessionFolderTurns[sessionId]).toEqual([]);
  });

  it('reads again when a turn ends during the read, and keeps the newer answer', async () => {
    const first = load();
    const forced = load({ isForced: true });
    expect(readFolderTurns).toHaveBeenCalledTimes(2);
    const joined = load();
    expect(readFolderTurns).toHaveBeenCalledTimes(2);
    answers[1]?.resolve([]);
    await Promise.all([forced, joined]);
    const kept = useAppStore.getState().sessionFolderTurns[sessionId];
    answers[0]?.resolve([]);
    await first;

    expect(useAppStore.getState().sessionFolderTurns[sessionId]).toBe(kept);
  });

  it('lists the reply that ended while the first read of the folder still ran', async () => {
    const turn = testTurn({ runId: 'run-2', changes: [{ relativePath: 'notes.md' }] });
    stubStoryInvoke({
      file_versions_folder_list_turns: readFolderTurns,
      file_versions_folder_finalize: { sessionId, runId: 'run-2', turn, kept: [] },
    });
    const first = load();
    const saved = finalizeFolderCapture({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId,
      runId: brandId<ProviderRunId>({ value: 'run-2' }),
      folderPaths: [turn.folderPath],
    });
    await vi.waitFor(() => expect(readFolderTurns).toHaveBeenCalledTimes(2));
    const card = load();
    answers[0]?.resolve([]);
    answers[1]?.resolve([turn]);
    await Promise.all([first, saved, card]);

    expect(useAppStore.getState().sessionFolderTurns[sessionId]).toEqual([turn]);
  });

  it('asks again after a read that failed', async () => {
    const failed = load();
    answers[0]?.reject(new Error('folder is away'));
    await expect(failed).rejects.toThrow('folder is away');
    const again = load();
    answers[1]?.resolve([]);
    await again;

    expect(useAppStore.getState().sessionFolderTurns[sessionId]).toEqual([]);
  });
});
