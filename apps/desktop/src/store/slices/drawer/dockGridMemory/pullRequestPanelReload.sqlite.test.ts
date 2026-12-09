// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type WorkspaceId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../storyHarness';
import { listWindowLayouts, saveWindowLayout } from '../../../../features/workspace/windowLayout';
import { captureWindowLocation } from '../../navigation/captureWindowLocation';
import { savedLocationOf } from '../../navigation/savedLocationOf';
import { sessionPlace } from '../../navigation/place';
import { EMPTY_DRAWER_GRID } from '../state';
import { storedDockGridOf } from './storedDockGrid';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });
const SAVED_AT = Date.parse('2026-12-01T12:00:00.000Z');
const PANEL = {
  kind: 'pull-request',
  sessionId: AUTO_SEED_SESSION,
  payload: { mountId: MOUNT },
} as const;

let store: StoryStore;

const bootOnSession = async (): Promise<void> => {
  await resetStoryStore();
  store.setState({
    workspaces: [aWorkspace({ id: WORKSPACE, name: 'Harborline' })],
    currentWorkspaceId: WORKSPACE,
    sessions: [aSession({ id: AUTO_SEED_SESSION, workspaceId: WORKSPACE })],
  });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  await bootOnSession();
});

describe('the pull request panel in the dock', () => {
  it('comes back after a restart', async () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: AUTO_SEED_SESSION }) });
    store.getState().openDrawer(PANEL);
    const state = store.getState();
    await saveWindowLayout({
      label: 'main',
      workspaceId: WORKSPACE,
      location: savedLocationOf({ location: captureWindowLocation({ state }) }),
      at: SAVED_AT,
    });
    const isSaved = await state.rememberDockGrid({
      sessionId: AUTO_SEED_SESSION,
      stored: storedDockGridOf({ grid: state.drawerGrid ?? EMPTY_DRAWER_GRID }),
      savedAt: SAVED_AT,
    });
    expect(isSaved).toBe(true);

    await bootOnSession();
    const {
      layouts: [layout],
    } = await listWindowLayouts({ nowMs: SAVED_AT });
    if (layout === undefined) {
      throw new Error('no window layout was saved');
    }
    await store.getState().restoreLocation({ location: layout.location });
    await store.getState().recallDockGrid({ sessionId: AUTO_SEED_SESSION });

    expect((store.getState().drawerGrid ?? EMPTY_DRAWER_GRID).columns.flat()).toContainEqual(PANEL);
  });
});
