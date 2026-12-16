// @vitest-environment happy-dom

import { brandId, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { importStore, resetStoryStore, type StoryStore } from '../../../storyHarness';
import { dockGridOwner } from '../dockGridWrites';
import { selectGridTool } from '../selectGridTool';
import { EMPTY_DRAWER_GRID, type DrawerRequest } from '../state';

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

const TERMINAL: DrawerRequest = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: DEV },
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const tool = (kind: string) => selectGridTool({ state: store.getState(), kind });

const terminalOf = (kind: string) => {
  const entry = tool(kind);
  return entry?.kind === 'terminal' ? entry.payload.terminalId : null;
};

describe('the extra panels of a Terminal are real cells of the dock', () => {
  beforeEach(async () => {
    await resetStoryStore();
    dockGridOwner.take({ sessionId: null });
    store.getState().openDrawer(TERMINAL);
  });

  it('finds an extra panel by its key and shows the shell it holds', async () => {
    await store.getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      side: 'right',
    });

    expect(terminalOf('terminal:2')).toBe(TEST);
    expect(terminalOf('terminal')).toBe(DEV);
    expect(tool('terminal:3')).toBeNull();
  });

  it('keeps the entry stable between reads so a selector does not loop', async () => {
    await store
      .getState()
      .splitTerminalShell({ workspaceId: WORKSPACE, sessionId: null, shellId: TEST, side: 'down' });

    expect(tool('terminal:2')).toBe(tool('terminal:2'));
  });

  it('shows the shell chosen in a panel, and the first one after it left', async () => {
    const { getState } = store;
    await getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      side: 'right',
    });
    await getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: LOGS,
      panelKey: 'terminal:2',
      index: 1,
    });

    getState().selectTerminalPanelShell({ panelKey: 'terminal:2', shellId: LOGS });
    expect(terminalOf('terminal:2')).toBe(LOGS);

    await getState().joinTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: LOGS,
      panelKey: 'terminal',
      index: 0,
    });
    expect(terminalOf('terminal:2')).toBe(TEST);
  });

  it('shows another shell in the first panel when its own went to a new panel', async () => {
    await store.getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: DEV,
      side: 'right',
      known: [DEV, TEST],
    });

    expect(terminalOf('terminal')).toBe(TEST);
    expect(terminalOf('terminal:2')).toBe(DEV);
  });

  it('keeps a width per panel key', async () => {
    await store.getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      side: 'right',
    });

    store.getState().resizeDockColumn({ kind: 'terminal:2', width: 512 });

    const { widths } = store.getState().drawerGrid ?? EMPTY_DRAWER_GRID;
    expect(widths['terminal:2']).toBe(512);
    expect(widths.terminal).toBeUndefined();
  });

  it('focuses one panel at a time and forgets the extra one when the first is focused', async () => {
    await store.getState().splitTerminalShell({
      workspaceId: WORKSPACE,
      sessionId: null,
      shellId: TEST,
      side: 'right',
    });

    store.getState().focusTerminalPanel({ panelKey: 'terminal:2' });
    expect(store.getState().terminalPanelView?.focused).toBe('terminal:2');

    store.getState().focusTerminalPanel({ panelKey: 'terminal' });
    expect(store.getState().terminalPanelView?.focused).toBeNull();
  });
});
