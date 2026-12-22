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
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  AUTO_SEED_NOW,
  AUTO_SEED_SESSION,
  seedAutoSession,
} from '@goodboy/db/test-helpers/auto-seeds';
import { getWorkspaceValue } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../storyHarness';
import { tauriDatabase } from '../../../../shared/lib/db';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../state';
import { storedDockGridOf } from './storedDockGrid';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const TERMINAL = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'term-1' }) },
} as const;
const BROWSER = { kind: 'browser', sessionId: null, payload: null } as const;

const UNDER_THE_PAGE: DrawerGrid = {
  columns: [[BROWSER], [TERMINAL]],
  bottom: { keys: ['terminal'], height: 320 },
  used: ['browser', 'terminal'],
  focus: { at: 'page' },
  widths: { browser: 700 },
  splits: {},
};

let store: StoryStore;

const boot = async (): Promise<void> => {
  await resetStoryStore();
  store.setState({
    workspaces: [aWorkspace({ id: WORKSPACE, name: 'Harborline' })],
    currentWorkspaceId: WORKSPACE,
    sessions: [aSession({ id: AUTO_SEED_SESSION, workspaceId: WORKSPACE })],
  });
};

const gridOf = (): DrawerGrid => store.getState().drawerGrid ?? EMPTY_DRAWER_GRID;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  await boot();
});

describe('the dock of the window across a restart', () => {
  it('brings the Terminal under the page and the Browser beside it back, in place', async () => {
    const isSaved = await store.getState().rememberDockGrid({
      workspaceId: WORKSPACE,
      stored: storedDockGridOf({ grid: UNDER_THE_PAGE }),
    });
    expect(isSaved).toBe(true);

    await boot();
    expect(gridOf().columns).toEqual([]);
    const recalled = await store.getState().recallDockGrid({ workspaceId: WORKSPACE });

    expect(recalled.kind).toBe('shown');
    expect(gridOf().columns.map((column) => column.map((panel) => panel.kind))).toEqual([
      ['browser'],
      ['terminal'],
    ]);
    expect(gridOf().bottom).toEqual({ keys: ['terminal'], height: 320 });
    expect(gridOf().widths).toEqual({ browser: 700 });
  });

  it('takes the shape of the newest saved session row once, then keeps its own value', async () => {
    const row = storedDockGridOf({ grid: UNDER_THE_PAGE });
    await storySqlite().execute(
      'INSERT INTO session_dock_grids (id, session_id, grid, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ['grid-1', AUTO_SEED_SESSION, row, AUTO_SEED_NOW, AUTO_SEED_NOW],
    );

    const first = await store.getState().recallDockGrid({ workspaceId: WORKSPACE });
    expect(first.kind).toBe('imported');
    expect(gridOf().bottom?.keys).toEqual(['terminal']);

    await store.getState().rememberDockGrid({
      workspaceId: WORKSPACE,
      stored: first.kind === 'none' ? '' : first.stored,
    });
    await storySqlite().execute('UPDATE session_dock_grids SET grid = ?, updated_at = ?', [
      storedDockGridOf({ grid: EMPTY_DRAWER_GRID }),
      AUTO_SEED_NOW + 99,
    ]);
    await boot();
    const second = await store.getState().recallDockGrid({ workspaceId: WORKSPACE });

    expect(second.kind).toBe('shown');
    expect(gridOf().bottom?.keys).toEqual(['terminal']);
    expect(
      await getWorkspaceValue({ db: tauriDatabase, workspaceId: WORKSPACE, key: 'shell.dock' }),
    ).not.toBeNull();
  });
});
