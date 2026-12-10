// @vitest-environment happy-dom

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importStore, resetStoryStore, type StoryStore } from '../../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).dbLibModuleMock(),
);

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
});

describe('maximizing a dock tool', () => {
  it('starts with nothing maximized', () => {
    expect(store.getState().maximizedDock ?? null).toBeNull();
  });

  it('names the tool, and restore clears it', () => {
    store.getState().maximizeDock({ kind: 'terminal' });
    expect(store.getState().maximizedDock).toBe('terminal');

    store.getState().maximizeDock({ kind: 'browser' });
    expect(store.getState().maximizedDock).toBe('browser');

    store.getState().restoreDock();
    expect(store.getState().maximizedDock).toBeNull();
  });

  it('keeps the grid as it was, so restore returns every tool to its place', () => {
    const before = store.getState().drawerGrid;
    store.getState().maximizeDock({ kind: 'ask' });
    store.getState().restoreDock();

    expect(store.getState().drawerGrid).toBe(before);
  });
});
