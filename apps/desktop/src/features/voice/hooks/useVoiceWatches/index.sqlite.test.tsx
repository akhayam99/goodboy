// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const engineLoad = vi.hoisted(() => ({ isFailing: false, calls: 0 }));

vi.mock('../../loadVoiceEngine', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../loadVoiceEngine')>();
  return {
    loadVoiceEngine: async () => {
      engineLoad.calls += 1;
      if (engineLoad.isFailing) {
        throw new Error('voice chunk missing');
      }
      return actual.loadVoiceEngine();
    },
  };
});

import { listVoiceWatches, saveVoiceWatch } from '@goodboy/db/voice-watches';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useVoiceWatches } from '.';

const SETTLE_WAIT_MS = 5_000;
const session = aSession({ goal: 'Retry webhooks without double credit' });
const workspaceId = session.workspaceId;

let store: StoryStore;

const plantExpired = async (): Promise<void> => {
  await storySqlite().execute(
    `INSERT INTO voice_turns (id, workspace_id, origin, source, said, languages, place, status, outcome, is_tainted, steps, items, created_at, updated_at)
     VALUES ('turn-w', ?, 'user', 'typed', 'earlier', '[]', '{"label":"","refs":[]}', 'done', 'done', 0, '[]', '[]', 1, 1)`,
    [workspaceId],
  );
  await saveVoiceWatch({
    db: storySqlite(),
    record: {
      id: 'watch-w',
      turnId: 'turn-w',
      workspaceId,
      condition: {
        kind: 'checksPassed',
        ref: { kind: 'pullRequest', id: 'repo#318', label: '#318' },
        expectedSha: null,
      },
      thenStep: null,
      state: 'waiting',
      expiresAt: new Date(Date.now() - 1_000).toISOString(),
      createdAt: new Date(Date.now() - 60_000).toISOString(),
    },
  });
};

const savedStates = async () =>
  (await listVoiceWatches({ db: storySqlite(), workspaceId })).map((watch) => watch.state);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  engineLoad.isFailing = false;
  engineLoad.calls = 0;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [workspaceId, 'Harborline', 'harborline', 1, 1],
  );
  store.setState({ sessions: [session], currentSessionId: session.id, voiceWatches: {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useVoiceWatches', () => {
  it('never loads the voice engine while nothing is watched', async () => {
    const loadWatches = vi.spyOn(store.getState(), 'loadVoiceWatches');
    renderHook(() => useVoiceWatches());

    await waitFor(() => expect(loadWatches).toHaveBeenCalled());
    await loadWatches.mock.results[0]?.value;
    await Promise.resolve();

    expect(engineLoad.calls).toBe(0);
  });

  it('reads the watches once and never again on its own while nothing is watched', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const loadWatches = vi.spyOn(store.getState(), 'loadVoiceWatches');
    renderHook(() => useVoiceWatches());
    await vi.waitFor(() => expect(store.getState().hasVoiceWatchesLoaded).toBe(true));

    vi.advanceTimersByTime(5 * 60_000);

    expect(loadWatches).toHaveBeenCalledTimes(1);
  });

  it('reads them again when the window comes to the front, for a watch another window set', async () => {
    renderHook(() => useVoiceWatches());
    await vi.waitFor(() => expect(store.getState().hasVoiceWatchesLoaded).toBe(true));
    await plantExpired();

    window.dispatchEvent(new Event('focus'));

    await vi.waitFor(async () => expect(await savedStates()).toEqual(['expired']), {
      timeout: SETTLE_WAIT_MS,
    });
  });

  it('keeps polling while a watch waits', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await plantExpired();
    engineLoad.isFailing = true;
    const loadWatches = vi.spyOn(store.getState(), 'loadVoiceWatches');
    renderHook(() => useVoiceWatches());
    await vi.waitFor(() => expect(engineLoad.calls).toBeGreaterThan(0));

    vi.advanceTimersByTime(60_000);

    expect(loadWatches).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledTimes(2));
  });

  it('settles a watch of the workspace you left', async () => {
    await plantExpired();
    store.setState({
      currentSessionId: null,
      sessions: [],
      currentWorkspaceId: brandId<WorkspaceId>({ value: 'workspace-northwind' }),
    });

    renderHook(() => useVoiceWatches());

    await vi.waitFor(async () => expect(await savedStates()).toEqual(['expired']), {
      timeout: SETTLE_WAIT_MS,
    });
    expect(engineLoad.calls).toBe(0);
  });

  it('keeps the same record when the rows did not change', async () => {
    await plantExpired();
    await store.getState().loadVoiceWatches({ workspaceId });
    const first = store.getState().voiceWatches;

    await store.getState().loadVoiceWatches({ workspaceId });

    expect(store.getState().voiceWatches).toBe(first);
  });

  it('keeps a watch waiting when the engine cannot load, and settles it on the next check', async () => {
    await plantExpired();
    engineLoad.isFailing = true;
    renderHook(() => useVoiceWatches());

    await waitFor(() => expect(engineLoad.calls).toBeGreaterThan(0));
    expect(await savedStates()).toEqual(['waiting']);

    engineLoad.isFailing = false;
    store.setState({ sessions: [session] });

    await waitFor(async () => expect(await savedStates()).toEqual(['expired']), {
      timeout: SETTLE_WAIT_MS,
    });
  });
});
