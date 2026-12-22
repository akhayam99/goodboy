// @vitest-environment happy-dom

import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { importStore, resetStoryStore, type StoryStore } from '../../../storyHarness';
import { layoutOf } from '../dockTabs/layoutOf';
import type { DrawerRequest } from '../state';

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

const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };
const MONITORING: DrawerRequest = { kind: 'monitoring', sessionId: null, payload: null };
const TERMINAL: DrawerRequest = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'tab-harborline-dev' }) },
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const view = () => {
  const state = store.getState();
  const grid = state.drawerGrid;
  const layout = layoutOf({
    columns: grid.columns,
    tabs: grid.tabs,
    bottom: grid.bottom?.keys,
  });
  return {
    bottom: grid.bottom?.keys ?? [],
    layout: layout.columns.map((column) => column.map((panel) => panel.kind)),
  };
};

describe('the bottom region under the page', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.getState().openDrawer(BROWSER);
    store.getState().openDrawer(MONITORING);
  });

  it('takes a tool dropped at the foot and leaves the dock with the rest', async () => {
    const isMoved = await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'bottom', index: 0 } });

    expect(isMoved).toBe(true);
    expect(view()).toEqual({ bottom: ['monitoring'], layout: [['browser']] });
  });

  it('puts a tool dropped on the first half before the one already there', async () => {
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'bottom', index: 0 } });
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'browser', target: { at: 'bottom', index: 0 } });

    expect(view().bottom).toEqual(['browser', 'monitoring']);
  });

  it('brings a tool back beside the page when it is dropped on the dock again', async () => {
    store.getState().openDrawer(TERMINAL);
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'bottom', index: 0 } });
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'page' } });

    expect(view().bottom).toEqual([]);
    expect(view().layout.flat()).toContain('monitoring');
  });

  it('undoes the move with one command and keeps the old grid when a stale write is refused', async () => {
    const before = store.getState().drawerGrid;
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'bottom', index: 0 } });
    await store.getState().undoLastOperation({});

    expect(store.getState().drawerGrid.columns).toEqual(before.columns);
    expect(view().bottom).toEqual([]);

    const isRefused = await store.getState().moveDockPanel({
      workspaceId: brandId<WorkspaceId>({ value: 'workspace-other' }),
      kind: 'monitoring',
      target: { at: 'bottom', index: 0 },
    });
    expect(isRefused).toBe(false);
    expect(view().bottom).toEqual([]);
  });

  it('keeps the region height per window and refuses one below the floor', async () => {
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'bottom', index: 0 } });
    store.getState().resizeDockBottom({ height: 320.4 });
    expect(store.getState().drawerGrid.bottom).toEqual({ keys: ['monitoring'], height: 320 });

    store.getState().resizeDockBottom({ height: 40 });
    expect(store.getState().drawerGrid.bottom?.height).toBe(320);
  });

  it('closes with its last tool', async () => {
    await store
      .getState()
      .moveDockPanel({ workspaceId: null, kind: 'monitoring', target: { at: 'bottom', index: 0 } });
    const entry = store
      .getState()
      .drawerGrid.columns.flat()
      .find((panel) => panel.kind === 'monitoring');
    if (entry === undefined) {
      throw new Error('monitoring is open');
    }
    store.getState().closeDrawerEntry({ entry });

    expect(store.getState().drawerGrid.bottom?.keys ?? []).toEqual([]);
  });
});
