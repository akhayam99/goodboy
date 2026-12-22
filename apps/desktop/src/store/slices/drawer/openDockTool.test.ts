// @vitest-environment happy-dom

import { brandId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountId, SessionId, WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { importStore, resetStoryStore, type StoryStore } from '../../storyHarness';
import { dockGridOwner } from './dockGridWrites';
import type { DrawerRequest } from './state';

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

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });

const PULL_REQUEST: DrawerRequest = {
  kind: 'pull-request',
  sessionId: SESSION_ID,
  payload: { mountId: MOUNT_ID },
};

const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const columnsOf = () =>
  store.getState().drawerGrid.columns.map((column) => column.map((panel) => panel.kind));

describe('a card opening a tool at the pointer', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.setState({
      sessions: [aSession({ id: SESSION_ID })],
      currentSessionId: SESSION_ID,
      currentWorkspaceId: WORKSPACE_ID,
    });
    dockGridOwner.take({ workspaceId: WORKSPACE_ID });
    store.getState().openDrawer(BROWSER);
  });

  it('opens the pull request as a column beside the browser', async () => {
    const isOpened = await store.getState().openDockTool({
      workspaceId: WORKSPACE_ID,
      request: PULL_REQUEST,
      target: { at: 'beside', key: 'browser', side: 'before' },
    });

    expect(isOpened).toBe(true);
    expect(columnsOf()).toEqual([['pull-request'], ['browser']]);
  });

  it('joins a cell as a tab when the pointer is on its upper half', async () => {
    await store.getState().openDockTool({
      workspaceId: WORKSPACE_ID,
      request: PULL_REQUEST,
      target: { at: 'tab', key: 'browser' },
    });

    const tabs = store.getState().drawerGrid.tabs;
    expect(tabs?.browser?.keys).toEqual(['browser', 'pull-request']);
    expect(tabs?.browser?.active).toBe('pull-request');
  });

  it('closes the opened tool again with undo', async () => {
    await store.getState().openDockTool({
      workspaceId: WORKSPACE_ID,
      request: PULL_REQUEST,
      target: { at: 'beside', key: 'browser', side: 'after' },
    });
    expect(columnsOf()).toEqual([['browser'], ['pull-request']]);

    expect(await store.getState().undoLastOperation({ shouldAnnounce: false })).toBe(true);
    expect(columnsOf()).toEqual([['browser']]);
  });

  it('opens the tool where the app decides when there is no target', async () => {
    await store.getState().openDockTool({
      workspaceId: WORKSPACE_ID,
      request: PULL_REQUEST,
      target: null,
    });

    expect(columnsOf().flat()).toContain('pull-request');
    expect(columnsOf().flat()).toContain('browser');
  });
});
