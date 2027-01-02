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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { STORAGE_DAY_MS } from './classifyStorageFolder';
import { scheduleStorageCheck } from './scheduleStorageCheck';
import type { StorageFolder } from './types';

const DELAY_MS = 90_000;

let useAppStore: StoryStore;

type FolderParams = Pick<StorageFolder, 'path' | 'origin'> & {
  readonly sizedAt?: number | null;
};

const folderOf = ({ path, origin, sizedAt = null }: FolderParams): StorageFolder => ({
  path,
  repoRoot: '/repos/ledger-core',
  branch: 'goodboy/retry',
  origin,
  why: origin === 'in-use' ? 'active-session' : 'archived-session',
  sessionId: null,
  sessionGoal: null,
  mountId: null,
  revision: null,
  ledgerId: null,
  workspaceId: null,
  sessionActivityAt: null,
  sizeBytes: sizedAt === null ? null : 4096,
  sizedAt,
  facts: null,
  keptAt: null,
  keptUntil: null,
});

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers();
  await resetStoryStore();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the storage check after launch', () => {
  it('measures the folders that can go and never walks one in use', async () => {
    const now = Date.now();
    const loadStorage = vi.fn(async () => undefined);
    const measureStorageSizes = vi.fn(async () => undefined);
    useAppStore.setState({
      hydrated: true,
      loadStorage,
      measureStorageSizes,
      storageFolders: [
        folderOf({ path: '/wt/in-use', origin: 'in-use' }),
        folderOf({ path: '/wt/archived', origin: 'archived' }),
        folderOf({ path: '/wt/left', origin: 'ledger', sizedAt: now - 2 * STORAGE_DAY_MS }),
        folderOf({ path: '/wt/measured', origin: 'ledger', sizedAt: now }),
      ],
    });

    scheduleStorageCheck({ get: useAppStore.getState, delayMs: DELAY_MS });
    await vi.advanceTimersByTimeAsync(DELAY_MS);

    expect(loadStorage).toHaveBeenCalledWith({ shouldMeasureAll: false });
    expect(measureStorageSizes).toHaveBeenCalledWith({ paths: ['/wt/archived', '/wt/left'] });
  });
});
