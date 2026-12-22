// @vitest-environment happy-dom

import { brandId, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { importStore, resetStoryStore, type StoryStore } from '../../../storyHarness';
import { dockGridOwner } from '../dockGridWrites';
import { layoutOf } from '../dockTabs/layoutOf';
import { panelFocusRingOf } from '../panelFocusRingOf';
import { shellPanelsOf } from '../shellPanelsOf';
import { EMPTY_DRAWER_GRID, type DrawerRequest } from '../state';
import { terminalLayoutOf } from './terminalLayoutOf';
import { terminalPanelsAfterLayout } from './terminalPanelsAfterLayout';
import { terminalPanelsOf, type TerminalPanel } from './terminalPanelsOf';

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

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-ledger-core' });
const DEV = brandId<TerminalTabId>({ value: 'tab-harborline-dev' });
const TEST = brandId<TerminalTabId>({ value: 'tab-harborline-test' });
const LOGS = brandId<TerminalTabId>({ value: 'tab-harborline-logs' });

const TERMINAL: DrawerRequest = { kind: 'terminal', sessionId: null, payload: { terminalId: DEV } };
const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const gridOf = () => store.getState().drawerGrid ?? EMPTY_DRAWER_GRID;

const dockKeysOf = () => {
  const grid = gridOf();
  return terminalLayoutOf({
    columns: layoutOf({
      columns: grid.columns,
      tabs: grid.tabs,
      bottom: grid.bottom?.keys,
      stage: grid.stage?.keys,
    }).columns.map((column) => column.map((panel) => panel.kind)),
    panels: terminalPanelsOf({ grid }),
    hidden: grid.stage?.keys,
  });
};

const split = async ({ shellId, side }: { shellId: TerminalTabId; side: 'right' | 'down' }) =>
  store.getState().splitTerminalShell({ workspaceId: WORKSPACE, shellId, side });

describe('the place of an extra Terminal panel', () => {
  it('reads back the layout it was taken from', () => {
    const panels: ReadonlyArray<TerminalPanel> = [
      { key: 'terminal', shells: [], side: null },
      { key: 'terminal:2', shells: [TEST], side: 'right' },
      { key: 'terminal:3', shells: [LOGS], side: 'down' },
    ];
    const layouts = [
      [['terminal:2'], ['browser', 'terminal'], ['terminal:3']],
      [
        ['browser', 'terminal:2'],
        ['terminal', 'terminal:3'],
      ],
      [['terminal:3', 'terminal:2'], ['terminal'], ['browser']],
    ];
    layouts.forEach((layout) => {
      const placed = terminalPanelsAfterLayout({ layout, panels });

      expect(terminalLayoutOf({ columns: placed.columns, panels: placed.panels })).toEqual(layout);
    });
  });
});

describe('an extra Terminal panel moves like any dock cell', () => {
  beforeEach(async () => {
    await resetStoryStore();
    dockGridOwner.take({ workspaceId: WORKSPACE });
    store.getState().openDrawer(BROWSER);
    store.getState().openDrawer(TERMINAL);
  });

  it('lands beside the panel the shell left', async () => {
    const before = dockKeysOf();
    await split({ shellId: TEST, side: 'right' });
    const home = before.findIndex((column) => column.includes('terminal'));

    expect(dockKeysOf()[home + 1]).toEqual(['terminal:2']);
  });

  it('moves left of the browser, comes back on undo, and a refused tab leaves it in place', async () => {
    await split({ shellId: TEST, side: 'right' });
    const placed = dockKeysOf();

    expect(
      await store.getState().moveDockPanel({
        workspaceId: WORKSPACE,
        kind: 'terminal:2',
        target: { at: 'beside', key: 'browser', side: 'before' },
      }),
    ).toBe(true);
    expect(dockKeysOf()[0]).toEqual(['terminal:2']);
    expect(store.getState().terminalPanelView?.focused).toBe('terminal:2');

    expect(await store.getState().undoLastOperation({ shouldAnnounce: false })).toBe(true);
    expect(dockKeysOf()).toEqual(placed);

    const kept = gridOf();
    expect(
      await store.getState().moveDockPanel({
        workspaceId: WORKSPACE,
        kind: 'terminal:2',
        target: { at: 'tab', key: 'browser' },
      }),
    ).toBe(false);
    expect(gridOf()).toBe(kept);
  });

  it('keeps its place when another panel moves around it', async () => {
    await split({ shellId: TEST, side: 'down' });
    const stacked = dockKeysOf().find((column) => column.includes('terminal:2'));

    await store.getState().moveDockPanel({
      workspaceId: WORKSPACE,
      kind: 'browser',
      target: { at: 'beside', key: 'terminal:2', side: 'after' },
    });

    expect(dockKeysOf().find((column) => column.includes('terminal:2'))).toEqual(stacked);
    expect(dockKeysOf().at(-1)).toEqual(['browser']);
  });

  it('sits in the F6 ring right after the first Terminal', async () => {
    await split({ shellId: TEST, side: 'right' });
    const state = store.getState();
    const ring = panelFocusRingOf({ panels: shellPanelsOf({ state }), grid: gridOf() });

    expect(ring.indexOf('terminal:2')).toBe(ring.indexOf('terminal') + 1);
  });

  it('leaves the dock when it is a guest of the stage', async () => {
    await split({ shellId: TEST, side: 'right' });
    store.setState({ drawerGrid: { ...gridOf(), stage: { keys: ['terminal:2'] } } });

    expect(dockKeysOf().flat()).not.toContain('terminal:2');
    expect(
      panelFocusRingOf({ panels: shellPanelsOf({ state: store.getState() }), grid: gridOf() }),
    ).toContain('terminal:2');
  });
});
