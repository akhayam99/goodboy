// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { openSettings } from '../settings/openSettings';
import { openInboxStudio } from './openInboxStudio';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  useAppStore.setState({ currentWorkspaceId: HARBORLINE });
});

describe('opening a studio through the one door', () => {
  it('opens the inbox on the current workspace and Back leaves it', () => {
    openInboxStudio({ focus: { provider: 'sentry' } });

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'inbox',
      focus: { provider: 'sentry', kind: null, recordKey: null, sessionId: null },
    });
    useAppStore.getState().back();
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('keeps the old state, opens no studio and says so when the other workspace never opens', async () => {
    const openWorkspace = vi.fn(async () => {
      throw new Error('workspace unavailable');
    });
    useAppStore.setState({ openWorkspace });

    openInboxStudio({ focus: {}, workspaceId: NORTHWIND });
    await Promise.resolve();
    await Promise.resolve();

    expect(openWorkspace).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().currentWorkspaceId).toBe(HARBORLINE);
    expect(useAppStore.getState().appStudio).toBeNull();
    await vi.waitFor(() =>
      expect(
        useAppStore
          .getState()
          .notifications.filter((notification) => notification.kind === 'error')
          .map((notification) => notification.title),
      ).toEqual(["Couldn't open this workspace"]),
    );
  });

  it('opens Settings from a door over the open studio without stacking it', () => {
    openInboxStudio({ focus: {} });
    openSettings({ scope: 'app', door: true });

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'settings' });
    useAppStore.getState().back();
    expect(useAppStore.getState().appStudio).toBeNull();
  });
});
