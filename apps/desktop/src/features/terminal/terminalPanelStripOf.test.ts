import { brandId, type WorkspaceId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { TerminalTab, TerminalTabId } from '../../shared/types/terminal';
import {
  EMPTY_DRAWER_GRID,
  EMPTY_TERMINAL_PANEL_VIEW,
  type DrawerGrid,
} from '../../store/slices/drawer/state';
import type { DockTerminal } from './dockTerminalsOf';
import type { TerminalWorktree } from './terminalWorktrees';
import { terminalPanelStripOf } from './terminalPanelStripOf';

const id = (value: string) => brandId<TerminalTabId>({ value });

const DEV = id('tab-harborline-dev');
const TEST = id('tab-harborline-test');
const LOGS = id('tab-harborline-logs');

const terminalOf = (shell: TerminalTabId): DockTerminal => {
  const tab: TerminalTab = {
    id: shell,
    owner: {
      kind: 'workspace',
      workspaceId: brandId<WorkspaceId>({ value: 'workspace-ledger-core' }),
    },
    title: 'zsh',
    cwd: null,
    status: 'running',
    createdAt: 0,
  };
  const worktree: TerminalWorktree = {
    key: 'harborline',
    kind: 'workspace',
    sessionId: null,
    projectId: null,
    projectName: 'Harborline',
    branch: null,
    path: null,
    folder: null,
    tabs: [tab],
  };
  return { tab, worktree, place: 'Harborline' };
};

const TERMINALS = [DEV, TEST, LOGS].map(terminalOf);

const GRID: DrawerGrid = {
  ...EMPTY_DRAWER_GRID,
  columns: [[{ kind: 'terminal', sessionId: null, payload: { terminalId: DEV } }]],
  terminals: {
    terminal: { shells: [DEV], side: null },
    'terminal:2': { shells: [LOGS, TEST], side: 'right' },
  },
};

const idsOf = (terminals: ReadonlyArray<DockTerminal>) => terminals.map((item) => item.tab.id);

describe('the shells a Terminal panel shows', () => {
  it('shows every shell when there is one panel', () => {
    const strip = terminalPanelStripOf({
      grid: EMPTY_DRAWER_GRID,
      view: EMPTY_TERMINAL_PANEL_VIEW,
      panelKey: 'terminal',
      terminals: TERMINALS,
      selectedId: DEV,
    });

    expect(idsOf(strip.terminals)).toEqual([DEV, TEST, LOGS]);
    expect(strip.selectedId).toBe(DEV);
  });

  it('shows the shells of the extra panel in its own order', () => {
    const strip = terminalPanelStripOf({
      grid: GRID,
      view: EMPTY_TERMINAL_PANEL_VIEW,
      panelKey: 'terminal:2',
      terminals: TERMINALS,
      selectedId: DEV,
    });

    expect(idsOf(strip.terminals)).toEqual([LOGS, TEST]);
    expect(strip.selectedId).toBe(LOGS);
  });

  it('shows the shell chosen in the extra panel', () => {
    const strip = terminalPanelStripOf({
      grid: GRID,
      view: { active: { 'terminal:2': TEST }, focused: null },
      panelKey: 'terminal:2',
      terminals: TERMINALS,
      selectedId: DEV,
    });

    expect(strip.selectedId).toBe(TEST);
  });

  it('keeps a shell no panel lists in the first panel', () => {
    const strip = terminalPanelStripOf({
      grid: GRID,
      view: EMPTY_TERMINAL_PANEL_VIEW,
      panelKey: 'terminal',
      terminals: [...TERMINALS, terminalOf(id('tab-harborline-new'))],
      selectedId: DEV,
    });

    expect(idsOf(strip.terminals)).toEqual([DEV, id('tab-harborline-new')]);
  });

  it('applies the saved order when the first panel is the only one', () => {
    const strip = terminalPanelStripOf({
      grid: {
        ...GRID,
        terminals: { terminal: { shells: [LOGS, DEV, TEST], side: null } },
      },
      view: EMPTY_TERMINAL_PANEL_VIEW,
      panelKey: 'terminal',
      terminals: TERMINALS,
      selectedId: TEST,
    });

    expect(idsOf(strip.terminals)).toEqual([LOGS, DEV, TEST]);
    expect(strip.selectedId).toBe(TEST);
  });
});
