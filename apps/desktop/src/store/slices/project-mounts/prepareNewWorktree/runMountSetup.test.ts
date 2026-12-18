vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../storyHarness';
import { SETUP_TIMEOUT_MS, runMountSetup } from './runMountSetup';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('runMountSetup', () => {
  it('stops the install when it outlasts the limit and reports the timeout', async () => {
    const cancelScript = vi.fn(async () => undefined);
    useAppStore.setState({
      runDiscoveredScript: () => new Promise(() => undefined),
      cancelScript,
    });

    const pending = runMountSetup({
      get: useAppStore.getState,
      sessionId: SESSION,
      mountId: MOUNT,
    })({
      command: 'pnpm install --frozen-lockfile',
      cwd: '/work/harborline/ledger-core',
    });
    await vi.advanceTimersByTimeAsync(SETUP_TIMEOUT_MS);

    expect(await pending).toEqual({ exitCode: -1, output: 'it took longer than 10 minutes' });
    expect(cancelScript).toHaveBeenCalledWith(SESSION, `setup:${MOUNT}`);
  });
});
