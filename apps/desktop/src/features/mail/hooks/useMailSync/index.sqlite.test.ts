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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useMailSync } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('reading on focus', () => {
  it('reads at most every 30 seconds', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const workspaceId = nextWorkspaceId();
    renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    loadMail.mockClear();
    const focus = () => window.dispatchEvent(new Event('focus'));

    focus();
    focus();
    vi.advanceTimersByTime(29_000);
    focus();
    expect(loadMail).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2_000);
    focus();
    expect(loadMail).toHaveBeenCalledTimes(2);
  });
});
