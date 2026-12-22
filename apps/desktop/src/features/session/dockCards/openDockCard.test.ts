// @vitest-environment happy-dom

import { brandId } from '@goodboy/types';
import { setWorkspaceValue } from '@goodboy/db';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MountId, SessionId, WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { importStore, resetStoryStore, type StoryStore } from '../../../store/storyHarness';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import { isDockCardOpen, openDockCard } from './openDockCard';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const OTHER_WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });
const TOOL = { kind: 'pull-request', sessionId: SESSION_ID, mountId: MOUNT_ID } as const;
const TARGET = { at: 'beside', key: 'browser', side: 'after' } as const;

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const gridKinds = () =>
  store
    .getState()
    .drawerGrid.columns.flat()
    .map((panel) => panel.kind);

describe('a branch dropped into the dock', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.setState({
      sessions: [aSession({ id: SESSION_ID })],
      currentSessionId: SESSION_ID,
      currentWorkspaceId: WORKSPACE_ID,
    });
    dockGridOwner.take({ workspaceId: WORKSPACE_ID });
    store.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
  });

  it('opens its changes beside the panel it was dropped on', async () => {
    expect(isDockCardOpen({ tool: TOOL })).toBe(false);

    expect(await openDockCard({ tool: TOOL, target: TARGET })).toBe(true);

    expect(gridKinds()).toContain('pull-request');
    expect(isDockCardOpen({ tool: TOOL })).toBe(true);
  });

  it('leaves the dock as it was when the dock write fails', async () => {
    const before = gridKinds();
    vi.mocked(setWorkspaceValue).mockRejectedValueOnce(new Error('database is locked'));

    expect(await openDockCard({ tool: TOOL, target: TARGET })).toBe(false);

    expect(gridKinds()).toEqual(before);
  });

  it('leaves the dock as it was when the workspace is no longer current', async () => {
    const before = gridKinds();
    dockGridOwner.take({ workspaceId: OTHER_WORKSPACE_ID });

    expect(await openDockCard({ tool: TOOL, target: TARGET })).toBe(false);

    expect(gridKinds()).toEqual(before);
  });
});
