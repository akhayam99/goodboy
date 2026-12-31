// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

const TARGET = { sessionId: nextSessionId(), delegationId: 'delegation-scout' };

const pressOf = () => ({
  ...TARGET,
  url: 'https://acme.test/',
  site: 'https://acme.test',
  by: 'hand' as const,
  isCovered: true,
  openTab: vi.fn(async () => 'live-1'),
});

const lends = () =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'browser_tab_lend');

describe('a press on Open before the start is loaded', () => {
  beforeEach(async () => {
    vi.resetModules();
    await resetStoryStore();
  }, STORE_IMPORT_TIMEOUT_MS);

  it(
    'opens and lends nothing after a Not now',
    async () => {
      const store = await importStore();
      const press = pressOf();

      const started = store.getState().startBrowserWork(press);
      store.getState().cancelBrowserStart(TARGET);
      await started;

      expect(press.openTab).not.toHaveBeenCalled();
      expect(lends()).toEqual([]);
      expect(store.getState().browserStarts).toEqual({});
    },
    STORE_IMPORT_TIMEOUT_MS,
  );

  it(
    'opens the page when a new press follows the Not now',
    async () => {
      const store = await importStore();
      const [first, second] = [pressOf(), pressOf()];

      const started = store.getState().startBrowserWork(first);
      store.getState().cancelBrowserStart(TARGET);
      await Promise.all([started, store.getState().startBrowserWork(second)]);

      expect(first.openTab).not.toHaveBeenCalled();
      expect(second.openTab).toHaveBeenCalledOnce();
    },
    STORE_IMPORT_TIMEOUT_MS,
  );
});
