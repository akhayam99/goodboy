// @vitest-environment happy-dom

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { storageFolderBlockOf } from './storageFolderBlockOf';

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

const PATH = '/repos/ledger-core/node_modules';
const UNREADABLE = 'Could not check for running processes, so this folder was kept';

type StateParams = {
  readonly isPlatformSupported: boolean;
};

let store: StoryStore;

const getOf = ({ isPlatformSupported }: StateParams) => {
  store.setState({
    monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported },
    monitorError: null,
    refreshMonitorSnapshot: async () => undefined,
    terminalTabs: {},
  });
  return store.getState;
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('storageFolderBlockOf', () => {
  it('keeps a folder nobody can vouch for when the system has no list of processes', async () => {
    const get = getOf({ isPlatformSupported: false });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBe(UNREADABLE);
  });

  it('leaves a folder that is moved whole to the system that refuses to move it', async () => {
    const get = getOf({ isPlatformSupported: false });

    const block = await storageFolderBlockOf({
      get,
      path: PATH,
      mountId: null,
      isMovedWhole: true,
    });

    expect(block).toBeNull();
  });

  it('frees a folder no process runs in where the processes are listed', async () => {
    const get = getOf({ isPlatformSupported: true });

    expect(await storageFolderBlockOf({ get, path: PATH, mountId: null })).toBeNull();
  });
});
