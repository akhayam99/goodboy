// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { useComposerDataLoad } from './index';

const session = aSession();

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const loadsWith = (loadPhaseRunsForSession: () => Promise<void>) => {
  const spies = {
    loadScripts: vi.fn(async () => undefined),
    loadPhaseTemplates: vi.fn(async () => undefined),
    loadPhaseRunsForSession: vi.fn(loadPhaseRunsForSession),
    loadAgentQueues: vi.fn(async () => undefined),
    drainSessionQueues: vi.fn(async () => undefined),
    reportError: vi.fn(async () => undefined),
  };
  useAppStore.setState(spies);
  return spies;
};

describe('useComposerDataLoad', () => {
  it('sends what waits in the queue once the agents are read', async () => {
    const spies = loadsWith(async () => undefined);

    renderHook(() => useComposerDataLoad({ session }));

    await vi.waitFor(() =>
      expect(spies.drainSessionQueues).toHaveBeenCalledWith({ sessionId: session.id }),
    );
    expect(spies.reportError).not.toHaveBeenCalled();
  });

  it('says that queued messages wait when the agents could not be read', async () => {
    const error = new Error('database is locked');
    const spies = loadsWith(async () => {
      throw error;
    });

    renderHook(() => useComposerDataLoad({ session }));

    await vi.waitFor(() =>
      expect(spies.reportError).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Couldn't read the queued messages",
          error,
          sessionId: session.id,
        }),
      ),
    );
    expect(spies.drainSessionQueues).not.toHaveBeenCalled();
  });
});
