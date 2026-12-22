// @vitest-environment happy-dom
const db = vi.hoisted(() => {
  const heldLoads: Array<() => void> = [];
  return {
    values: new Map<string, string>(),
    rows: new Map<string, { readonly grid: string; readonly savedAt: number }>(),
    failSaves: false,
    holdLoads: false,
    heldLoads,
  };
});

type ValueTarget = {
  readonly workspaceId: string;
  readonly key: string;
};

type ValueWrite = ValueTarget & {
  readonly value: string | null;
};

type RowTarget = {
  readonly workspaceId: string;
};

const valueKeyOf = ({ workspaceId, key }: ValueTarget): string => `${workspaceId}|${key}`;

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    getWorkspaceValue: vi.fn(async (target: ValueTarget) => {
      if (db.holdLoads) {
        await new Promise<void>((resolve) => db.heldLoads.push(resolve));
      }
      return db.values.get(valueKeyOf(target)) ?? null;
    }),
    getNewestWorkspaceDockGrid: vi.fn(async ({ workspaceId }: RowTarget) => {
      return db.rows.get(workspaceId) ?? null;
    }),
    setWorkspaceValue: vi.fn(async ({ value, ...target }: ValueWrite) => {
      if (db.failSaves) {
        throw new Error('disk full');
      }
      if (value === null) {
        db.values.delete(valueKeyOf(target));
        return;
      }
      db.values.set(valueKeyOf(target), value);
    }),
  }),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { BOARD_PLACE, sessionPlace } from '../../../../store/slices/navigation/place';
import { gridAfterOpen } from '../../../../store/slices/drawer/gridAfterOpen';
import {
  EMPTY_DRAWER_GRID,
  type DrawerGrid,
  type DrawerRequest,
} from '../../../../store/slices/drawer/state';
import {
  parseStoredDockGrid,
  storedDockGridOf,
} from '../../../../store/slices/drawer/dockGridMemory/storedDockGrid';
import { panelFocusKeyOf } from '../../../../store/slices/drawer/panelFocusKeyOf';
import { shellPanelsOf } from '../../../../store/slices/drawer/shellPanelsOf';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { watchWindowDockGrid } from './watchWindowDockGrid';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const OTHER_WS = brandId<WorkspaceId>({ value: 'ws-northwind' });
const S1 = brandId<SessionId>({ value: 'session-ledger-core' });
const S2 = brandId<SessionId>({ value: 'session-notify-relay' });
const KEY = 'shell.dock';

const TERMINAL_ID = brandId<TerminalTabId>({ value: 'ws:ws-harborline::t1' });
const TERMINAL_TAB = {
  id: TERMINAL_ID,
  owner: { kind: 'workspace', workspaceId: WS },
  title: 'pnpm dev',
  cwd: null,
  status: 'running',
  createdAt: 0,
} as const;

const TERMINAL: DrawerRequest = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: TERMINAL_ID },
};
const BROWSER: DrawerRequest = { kind: 'browser', sessionId: S1, payload: null };
const MONITOR: DrawerRequest = { kind: 'monitoring', sessionId: null, payload: null };

const SAVED: DrawerGrid = {
  columns: [[BROWSER], [TERMINAL]],
  used: ['browser', 'terminal'],
  focus: { at: 'tool', kind: 'browser' },
  widths: { browser: 760 },
  splits: {},
};

const AT_BOTTOM: DrawerGrid = {
  columns: [[BROWSER], [TERMINAL]],
  bottom: { keys: ['terminal'], height: 320 },
  used: ['browser', 'terminal'],
  focus: { at: 'page' },
  widths: { browser: 700 },
  splits: {},
};

let store: StoryStore;
let stop: (() => void) | null = null;
const reportError = vi.fn(async () => undefined);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const state = () => store.getState();

const settle = async () => {
  await vi.advanceTimersByTimeAsync(10);
};

const toolKinds = () => state().drawerGrid.columns.map((column) => column.map((p) => p.kind));

type SaveParams = {
  readonly workspaceId: WorkspaceId;
  readonly grid: DrawerGrid;
};

const saveWindow = ({ workspaceId, grid }: SaveParams) => {
  db.values.set(valueKeyOf({ workspaceId, key: KEY }), storedDockGridOf({ grid }));
};

type RowParams = SaveParams & {
  readonly savedAt?: number;
};

const saveSessionRow = ({ workspaceId, grid, savedAt = 1 }: RowParams) => {
  db.rows.set(workspaceId, { grid: storedDockGridOf({ grid }), savedAt });
};

const savedWindow = ({ workspaceId }: { readonly workspaceId: WorkspaceId }) =>
  JSON.parse(db.values.get(valueKeyOf({ workspaceId, key: KEY })) ?? '{}');

const goTo = async ({ sessionId }: { readonly sessionId: SessionId | null }) => {
  state().navigate({ to: sessionId === null ? BOARD_PLACE : sessionPlace({ sessionId }) });
  await settle();
};

const watch = async () => {
  stop = watchWindowDockGrid({ store, delayMs: 0 });
  await settle();
};

beforeEach(async () => {
  vi.useFakeTimers();
  db.values.clear();
  db.rows.clear();
  db.failSaves = false;
  db.holdLoads = false;
  db.heldLoads.splice(0, db.heldLoads.length);
  reportError.mockClear();
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WS,
    currentSessionId: null,
    terminalTabs: { [`ws:${WS}`]: [TERMINAL_TAB] },
    sessions: [aSession({ id: S1, workspaceId: WS }), aSession({ id: S2, workspaceId: WS })],
    setCurrentSession: async (id: SessionId | null) => {
      store.setState({ currentSessionId: id });
    },
    selectAgent: async () => undefined,
    reportError,
  });
});

afterEach(() => {
  stop?.();
  stop = null;
  vi.useRealTimers();
});

describe('one dock for the workspace window', () => {
  it('moves nothing when the window goes from one session to the next and back', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    await watch();
    await goTo({ sessionId: S1 });
    const shown = state().drawerGrid;

    await goTo({ sessionId: S2 });
    expect(state().drawerGrid).toBe(shown);
    await goTo({ sessionId: S1 });
    expect(state().drawerGrid).toBe(shown);
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);
  });

  it('reads no row of a session when the window changes session', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    await watch();
    await goTo({ sessionId: S1 });
    const shown = state().drawerGrid;
    saveSessionRow({ workspaceId: WS, grid: SAVED, savedAt: Date.now() + 5000 });

    await goTo({ sessionId: S2 });

    expect(state().drawerGrid).toBe(shown);
  });

  it('brings every saved tool back in its place after a restart', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });

    await watch();

    expect(toolKinds()).toEqual([['browser'], ['terminal']]);
    expect(state().drawerGrid.bottom).toEqual({ keys: ['terminal'], height: 320 });
    expect(state().drawerGrid.widths).toEqual({ browser: 700 });
  });

  it('brings a tool placed among the sessions back with its stage key', async () => {
    saveWindow({
      workspaceId: WS,
      grid: { ...SAVED, stage: { keys: ['browser'] }, focus: { at: 'page' } },
    });

    await watch();

    expect(state().drawerGrid.stage?.keys).toEqual(['browser']);
    expect(toolKinds().flat().sort()).toEqual(['browser', 'terminal']);
  });

  it('keeps the focus of the window, not the one saved', async () => {
    saveWindow({ workspaceId: WS, grid: SAVED });
    store.setState((current) => ({ drawerGrid: { ...current.drawerGrid, focus: { at: 'page' } } }));

    await watch();

    expect(panelFocusKeyOf({ panels: shellPanelsOf({ state: state() }) })).not.toBe('browser');
  });

  it('takes the shape of the newest saved session row on the first launch and keeps it', async () => {
    saveSessionRow({ workspaceId: WS, grid: AT_BOTTOM });

    await watch();

    expect(toolKinds()).toEqual([['browser'], ['terminal']]);
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);
    expect(savedWindow({ workspaceId: WS })).toMatchObject({ bottom: { keys: ['terminal'] } });
  });

  it('reads the old rows for the first import only', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    saveSessionRow({ workspaceId: WS, grid: SAVED, savedAt: Date.now() + 5000 });

    await watch();

    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);
  });

  it('opens nothing for a window with no saved dock and no old row', async () => {
    await watch();

    expect(toolKinds()).toEqual([]);
    expect(db.values.size).toBe(0);
  });

  it('gives two workspaces two shapes that never meet', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    saveWindow({ workspaceId: OTHER_WS, grid: { ...SAVED, columns: [[TERMINAL]], widths: {} } });
    await watch();
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);

    store.setState({ currentWorkspaceId: OTHER_WS, drawerGrid: EMPTY_DRAWER_GRID });
    await settle();

    expect(toolKinds()).toEqual([['terminal']]);
    expect(state().drawerGrid.bottom).toBeUndefined();
    state().resizeDockColumn({ kind: 'terminal', width: 555 });
    await settle();
    expect(savedWindow({ workspaceId: OTHER_WS }).widths).toEqual({ terminal: 555 });
    expect(savedWindow({ workspaceId: WS }).widths).toEqual({ browser: 700 });
  });

  it('opens the default layout of a version 2 row and says nothing', async () => {
    db.values.set(
      valueKeyOf({ workspaceId: WS, key: KEY }),
      JSON.stringify({
        version: 2,
        columns: [[BROWSER]],
        used: ['browser'],
        focus: { at: 'page' },
        widths: {},
      }),
    );

    await watch();

    expect(toolKinds()).toEqual([]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('shows the default layout and says so once when the value does not parse', async () => {
    db.values.set(valueKeyOf({ workspaceId: WS, key: KEY }), '{"version":3,"columns":"nope"}');

    await watch();
    window.dispatchEvent(new Event('focus'));
    await settle();

    expect(toolKinds()).toEqual([]);
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: WS, title: expect.stringContaining('window') }),
    );
  });

  it('saves a change under the workspace, after a pause', async () => {
    await watch();
    state().openDrawer(TERMINAL);
    await settle();

    expect(savedWindow({ workspaceId: WS })).toMatchObject({ columns: [[{ kind: 'terminal' }]] });
  });

  it('keeps the previous value when a save fails, and says so', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    await watch();
    db.failSaves = true;
    state().openDrawer(MONITOR);
    await settle();

    expect(savedWindow({ workspaceId: WS }).columns).toHaveLength(2);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: WS,
        title: "Couldn't save the panels of this window",
      }),
    );
  });

  it('drops a value that comes back after the user opened a tool', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    db.holdLoads = true;
    await watch();

    state().openDrawer(MONITOR);
    db.holdLoads = false;
    db.heldLoads.splice(0).forEach((release) => release());
    await settle();

    expect(toolKinds().flat()).toContain('monitoring');
    expect(state().drawerGrid.bottom).toBeUndefined();
  });

  it('drops a value that comes back after the window left the workspace', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    db.holdLoads = true;
    await watch();

    store.setState({ currentWorkspaceId: OTHER_WS, drawerGrid: EMPTY_DRAWER_GRID });
    db.holdLoads = false;
    db.heldLoads.splice(0).forEach((release) => release());
    await settle();

    expect(toolKinds()).toEqual([]);
  });

  it('reads the newer layout of another window when this window takes the focus', async () => {
    saveWindow({ workspaceId: WS, grid: AT_BOTTOM });
    await watch();
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);

    saveWindow({ workspaceId: WS, grid: SAVED });
    window.dispatchEvent(new Event('focus'));
    await settle();

    expect(state().drawerGrid.bottom).toBeUndefined();
    expect(toolKinds()).toEqual([['browser'], ['terminal']]);
  });
});

describe('moving a panel and resetting the layout', () => {
  const openPair = async () => {
    await watch();
    await goTo({ sessionId: S1 });
    state().openDrawer(TERMINAL);
    state().openDrawer(BROWSER);
    await settle();
  };

  it('moves a panel, saves the grid on the workspace and focuses the panel', async () => {
    await openPair();

    const isMoved = await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'above', key: 'terminal' },
    });
    await settle();

    expect(isMoved).toBe(true);
    expect(toolKinds()).toEqual([['browser', 'terminal']]);
    expect(panelFocusKeyOf({ panels: shellPanelsOf({ state: state() }) })).toBe('browser');
    expect(savedWindow({ workspaceId: WS })).toMatchObject({
      columns: [[{ kind: 'browser' }, { kind: 'terminal' }]],
    });
  });

  it('keeps the terminal at the bottom after the Board and another session', async () => {
    await watch();
    await goTo({ sessionId: S1 });
    state().openDrawer(TERMINAL);
    await settle();
    const isMoved = await state().moveDockPanel({
      workspaceId: WS,
      kind: 'terminal',
      target: { at: 'bottom', index: 0 },
    });
    await settle();
    expect(isMoved).toBe(true);
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);

    await goTo({ sessionId: null });
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);
    await goTo({ sessionId: S2 });
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);
    await goTo({ sessionId: S1 });
    expect(state().drawerGrid.bottom?.keys).toEqual(['terminal']);
    expect(savedWindow({ workspaceId: WS })).toMatchObject({ bottom: { keys: ['terminal'] } });
  });

  it('merges a panel into another cell, saves the tab list and focuses the panel', async () => {
    await openPair();

    const isMoved = await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'tab', key: 'terminal' },
    });
    await settle();

    expect(isMoved).toBe(true);
    expect(
      shellPanelsOf({ state: state() }).layout.map((column) => column.map((p) => p.kind)),
    ).toEqual([['terminal']]);
    expect(state().drawerGrid.tabs).toEqual({
      terminal: { keys: ['terminal', 'browser'], active: 'browser' },
    });
    expect(savedWindow({ workspaceId: WS })).toMatchObject({
      tabs: { terminal: { keys: ['terminal', 'browser'], active: 'browser' } },
    });
  });

  it('tears a tab out of its cell and leaves a plain panel behind', async () => {
    await openPair();
    await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'tab', key: 'terminal' },
    });
    await settle();

    const isMoved = await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      unit: 'panel',
      target: { at: 'beside', key: 'terminal', side: 'after' },
    });
    await settle();

    expect(isMoved).toBe(true);
    expect(toolKinds()).toEqual([['terminal'], ['browser']]);
    expect(state().drawerGrid.tabs).toBeUndefined();
  });

  it('reads a saved tab list back', async () => {
    await openPair();
    await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'tab', key: 'terminal' },
    });

    const saved = storedDockGridOf({ grid: state().drawerGrid });

    expect(parseStoredDockGrid({ raw: saved })?.tabs).toEqual(state().drawerGrid.tabs);
  });

  it('does nothing for a panel that already left the grid', async () => {
    await openPair();
    const terminal = state()
      .drawerGrid.columns.flat()
      .find((panel) => panel.kind === 'terminal');
    if (terminal === undefined) {
      throw new Error('terminal is in the grid');
    }
    state().closeDrawerEntry({ entry: terminal });
    const before = state().drawerGrid;

    const isMoved = await state().moveDockPanel({
      workspaceId: WS,
      kind: 'terminal',
      target: { at: 'above', key: 'browser' },
    });

    expect(isMoved).toBe(false);
    expect(state().drawerGrid).toBe(before);
  });

  it('keeps a move that lands after the window went to another session', async () => {
    await openPair();

    const moving = state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'above', key: 'terminal' },
    });
    state().navigate({ to: sessionPlace({ sessionId: S2 }) });

    expect(await moving).toBe(true);
    await settle();
    expect(toolKinds()).toEqual([['browser', 'terminal']]);
  });

  it('drops a move that lands after the window left the workspace it named', async () => {
    await openPair();
    const before = toolKinds();

    const moving = state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'above', key: 'terminal' },
    });
    store.setState({ currentWorkspaceId: OTHER_WS });
    await settle();

    expect(await moving).toBe(false);
    expect(toolKinds()).toEqual(before);
  });

  it('rejects a move that names another workspace than the one on screen', async () => {
    await openPair();
    const before = state().drawerGrid;

    const isMoved = await state().moveDockPanel({
      workspaceId: OTHER_WS,
      kind: 'browser',
      target: { at: 'above', key: 'terminal' },
    });
    await settle();

    expect(isMoved).toBe(false);
    expect(state().drawerGrid).toBe(before);
    expect(db.values.has(valueKeyOf({ workspaceId: OTHER_WS, key: KEY }))).toBe(false);
  });

  it('skips the save of a queued move once a panel closed under it', async () => {
    await openPair();
    const terminal = state()
      .drawerGrid.columns.flat()
      .find((panel) => panel.kind === 'terminal');
    if (terminal === undefined) {
      throw new Error('terminal is in the grid');
    }

    const moving = state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'above', key: 'terminal' },
    });
    state().closeDrawerEntry({ entry: terminal });

    expect(await moving).toBe(false);
    await settle();
    expect(savedWindow({ workspaceId: WS }).columns).toEqual([
      [expect.objectContaining({ kind: 'browser' })],
    ]);
  });

  it('keeps the panels where they were when the save fails, and says so', async () => {
    await openPair();
    const before = state().drawerGrid;
    db.failSaves = true;

    const isMoved = await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'page' },
    });

    expect(isMoved).toBe(false);
    expect(state().drawerGrid).toBe(before);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: WS, title: "Couldn't move the panel" }),
    );
  });

  it('resets the layout and Undo brings back the panels and their sizes', async () => {
    await openPair();
    await state().moveDockPanel({
      workspaceId: WS,
      kind: 'browser',
      target: { at: 'above', key: 'terminal' },
    });
    state().resizeDockRow({ kinds: ['browser', 'terminal'], share: 0.3 });
    await settle();
    const arranged = state().drawerGrid;

    const isReset = await state().resetDockGrid({ workspaceId: WS });
    await settle();

    expect(isReset).toBe(true);
    expect(toolKinds()).toEqual([['terminal'], ['browser']]);
    expect(state().drawerGrid.splits).toEqual({});
    expect(state().undoNotices.at(-1)?.toast.message).toBe('Panel layout reset');

    expect(await state().undoLastOperation()).toBe(true);
    await settle();

    expect(toolKinds()).toEqual([['browser', 'terminal']]);
    expect(state().drawerGrid.splits).toEqual(arranged.splits);
  });

  it('undoes nothing once the panels changed after the reset', async () => {
    await openPair();
    await state().moveDockPanel({ workspaceId: WS, kind: 'browser', target: { at: 'page' } });
    await state().resetDockGrid({ workspaceId: WS });
    state().openDrawer(MONITOR);
    await settle();
    const after = state().drawerGrid;

    expect(await state().undoLastOperation()).toBe(false);
    expect(state().drawerGrid).toBe(after);
  });

  it('resets nothing when the panels already sit where they open', async () => {
    await openPair();
    const before = state().drawerGrid;

    expect(await state().resetDockGrid({ workspaceId: WS })).toBe(false);
    expect(state().drawerGrid).toBe(before);
  });
});

describe('a value written with a face and a detail by an older build', () => {
  it('reads the layout and writes the next value without the face', async () => {
    db.rows.set(WS, {
      grid: JSON.stringify({
        version: 3,
        columns: [[BROWSER]],
        used: ['browser'],
        focus: { at: 'page' },
        widths: { browser: 520 },
        face: 'desk',
        detail: [{ kind: 'transcript', agentId: 'agent-implementer' }],
      }),
      savedAt: 1,
    });

    await watch();
    state().resizeDockColumn({ kind: 'browser', width: 600 });
    await settle();

    expect(state().drawerGrid.widths).toEqual({ browser: 600 });
    const written = savedWindow({ workspaceId: WS });
    expect(written).not.toHaveProperty('face');
    expect(written).not.toHaveProperty('detail');
    expect(state().drawer?.kind).not.toBe('transcript');
  });
});
