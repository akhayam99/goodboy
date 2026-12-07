vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { runLifecycle } from './runLifecycle';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a lifecycle step with no command on this system', () => {
  it('starts no run and shows the provider docs link', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });

    await runLifecycle(useAppStore.setState, useAppStore.getState, {
      providerId: 'gemini',
      action: 'logout',
    });

    const gemini = useAppStore.getState().providerLifecycle.gemini;
    expect(gemini.phase).toBe('error');
    expect(gemini.action).toBe('logout');
    expect(gemini.runId).toBeNull();
    expect(gemini.errorTail).toContain('https://antigravity.google/cli');
  });

  it('still runs the same step on macOS', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)' });
    stubStoryInvoke({ provider_lifecycle_run: null });

    await runLifecycle(useAppStore.setState, useAppStore.getState, {
      providerId: 'gemini',
      action: 'logout',
    });

    const gemini = useAppStore.getState().providerLifecycle.gemini;
    expect(gemini.command).toBe(
      'rm -rf ~/.gemini/antigravity-cli && echo "antigravity credentials removed"',
    );
    expect(gemini.runId).not.toBeNull();
  });
});
