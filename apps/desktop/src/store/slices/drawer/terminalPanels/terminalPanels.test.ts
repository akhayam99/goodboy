// @vitest-environment happy-dom

import { brandId, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { aSession } from '@goodboy/types/testing';
import { importStore, resetStoryStore, type StoryStore } from '../../../storyHarness';
import { dockGridOwner } from '../dockGridWrites';
import { EMPTY_DRAWER_GRID, type DrawerRequest } from '../state';
import { terminalPanelKeyOf } from './terminalPanelKeyOf';
import { terminalPanelsOf } from './terminalPanelsOf';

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
const OTHER_WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-notify-relay' });
const DEV = brandId<TerminalTabId>({ value: 'tab-harborline-dev' });
const TEST = brandId<TerminalTabId>({ value: 'tab-harborline-test' });
const LOGS = brandId<TerminalTabId>({ value: 'tab-harborline-logs' });
const NEW = brandId<TerminalTabId>({ value: 'tab-harborline-new' });

const TERMINAL: DrawerRequest = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: DEV },
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const grid = () => store.getState().drawerGrid ?? EMPTY_DRAWER_GRID;

const view = () =>
  terminalPanelsOf({ grid: grid() }).map((panel) => ({
    key: panel.key,
    shells: panel.shells,
    side: panel.side,
  }));

type SplitParams = {
  readonly shellId: TerminalTabId;
  readonly side?: 'right' | 'down';
};

const split = ({ shellId, side = 'right' }: SplitParams) =>
  store.getState().splitTerminalShell({ workspaceId: WORKSPACE, sessionId: null, shellId, side });

describe('a Terminal can have up to three panels', () => {
  beforeEach(async () => {
    await resetStoryStore();
    dockGridOwner.take({ sessionId: null });
    store.getState().openDrawer(TERMINAL);
  });

  it('starts with one panel that holds every shell', () => {
    expect(view()).toEqual([{ key: 'terminal', shells: [], side: null }]);
    expect(terminalPanelKeyOf({ grid: grid(), shellId: DEV })).toBe('terminal');
  });

  it('splits a shell into the next panel, on the side it was dropped', async () => {
    expect(await split({ shellId: TEST, side: 'down' })).toBe(true);

    expect(view()).toEqual([
      { key: 'terminal', shells: [], side: null },
      { key: 'terminal:2', shells: [TEST], side: 'down' },
    ]);
    expect(terminalPanelKeyOf({ grid: grid(), shellId: TEST })).toBe('terminal:2');
    expect(terminalPanelKeyOf({ grid: grid(), shellId: DEV })).toBe('terminal');
  });

  it('sends a shell no panel knows to the first panel', async () => {
    await split({ shellId: TEST });

    expect(terminalPanelKeyOf({ grid: grid(), shellId: NEW })).toBe('terminal');
  });

  it('refuses a fourth panel and keeps the grid it had', async () => {
    await split({ shellId: TEST });
    await split({ shellId: LOGS });
    const before = grid();

    expect(await split({ shellId: DEV })).toBe(false);
    expect(grid()).toBe(before);
    expect(view().map((panel) => panel.key)).toEqual(['terminal', 'terminal:2', 'terminal:3']);
  });

  it('reuses the lowest free key after a panel closed', async () => {
    await split({ shellId: TEST });
    await split({ shellId: LOGS });
    await store
      .getState()
      .closeTerminalPanel({ workspaceId: WORKSPACE, sessionId: null, panelKey: 'terminal:2' });
    await split({ shellId: NEW });

    expect(view().map((panel) => panel.key)).toEqual(['terminal', 'terminal:2', 'terminal:3']);
    expect(terminalPanelKeyOf({ grid: grid(), shellId: NEW })).toBe('terminal:2');
  });

  it('does not split the only shell of a panel into another panel', async () => {
    await split({ shellId: TEST });
    const before = grid();

    expect(await split({ shellId: TEST })).toBe(false);
    expect(grid()).toBe(before);
  });

  it('joins a shell into a panel at an index and drops the panel it left empty', async () => {
    await split({ shellId: TEST });

    const isJoined = await store.getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      panelKey: 'terminal',
      index: 0,
    });

    expect(isJoined).toBe(true);
    expect(view()).toEqual([{ key: 'terminal', shells: [TEST], side: null }]);
  });

  it('orders the shells of a panel by the index it joins at', async () => {
    await split({ shellId: TEST });
    await split({ shellId: LOGS });
    await store.getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: LOGS,
      panelKey: 'terminal:2',
      index: 0,
    });

    expect(view()).toEqual([
      { key: 'terminal', shells: [], side: null },
      { key: 'terminal:2', shells: [LOGS, TEST], side: 'right' },
    ]);
  });

  it('refuses a join into a panel that is not open', async () => {
    const before = grid();

    const isJoined = await store.getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: DEV,
      panelKey: 'terminal:3',
      index: 0,
    });

    expect(isJoined).toBe(false);
    expect(grid()).toBe(before);
  });

  it('moves the shells of a closed panel to the oldest one and kills none', async () => {
    await split({ shellId: TEST });
    await split({ shellId: LOGS });
    await store
      .getState()
      .closeTerminalPanel({ workspaceId: WORKSPACE, sessionId: null, panelKey: 'terminal:2' });

    expect(view()).toEqual([
      { key: 'terminal', shells: [TEST], side: null },
      { key: 'terminal:3', shells: [LOGS], side: 'right' },
    ]);
  });

  it('closes the Terminal with its last panel and forgets the shell map', async () => {
    await split({ shellId: TEST });
    const entry = grid().columns.flat()[0];
    if (entry === undefined) {
      throw new Error('the Terminal is open');
    }

    store.getState().closeDrawerEntry({ entry });

    expect(view()).toEqual([]);
    expect(grid().terminals).toBeUndefined();
  });

  it('keeps the shell map when another tool opens beside the Terminal', async () => {
    await split({ shellId: TEST });
    store.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });

    expect(view().map((panel) => panel.key)).toEqual(['terminal', 'terminal:2']);
  });

  it('changes nothing when the session belongs to another workspace', async () => {
    const session = aSession({ workspaceId: OTHER_WORKSPACE });
    store.setState({ sessions: [session] });
    dockGridOwner.take({ sessionId: session.id });
    const before = grid();

    const isSplit = await store.getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: session.id,
      shellId: TEST,
      side: 'right',
    });

    expect(isSplit).toBe(false);
    expect(grid()).toBe(before);
  });

  it('undoes a split with one command', async () => {
    const before = grid();
    await split({ shellId: TEST });

    expect(await store.getState().undoLastOperation({})).toBe(true);

    expect(grid()).toStrictEqual(before);
  });

  it('undoes a join with one command and brings the emptied panel back', async () => {
    await split({ shellId: TEST });
    const afterSplit = grid();
    await store.getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      panelKey: 'terminal',
      index: 0,
    });

    expect(await store.getState().undoLastOperation({})).toBe(true);

    expect(grid()).toStrictEqual(afterSplit);
  });

  it('leaves no stage cell behind when a staged panel is closed', async () => {
    await split({ shellId: TEST });
    store.setState({ drawerGrid: { ...grid(), stage: { keys: ['terminal:2'] } } });

    await store
      .getState()
      .closeTerminalPanel({ workspaceId: WORKSPACE, sessionId: null, panelKey: 'terminal:2' });

    expect(grid().stage).toBeUndefined();
  });

  it('leaves no stage cell behind when a join retires a staged panel', async () => {
    await split({ shellId: TEST });
    store.setState({ drawerGrid: { ...grid(), stage: { keys: ['terminal:2'] } } });

    await store.getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      panelKey: 'terminal',
      index: 0,
    });

    expect(view().map((panel) => panel.key)).toEqual(['terminal']);
    expect(grid().stage).toBeUndefined();
  });
});
