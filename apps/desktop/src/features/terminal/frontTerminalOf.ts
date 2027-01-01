import type { WorkspaceId } from '@goodboy/types';
import type { TerminalTab } from '../../shared/types/terminal';
import { EMPTY_DRAWER_GRID, EMPTY_TERMINAL_PANEL_VIEW } from '../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import type { AppState } from '../../store/types';
import { dockTerminalIdOf } from './dockTerminalIdOf';
import { dockTerminalsOf } from './dockTerminalsOf';
import { shownTerminalOf } from './shownTerminalOf';
import { terminalGroupsInState } from './terminalGroupsInState';
import { terminalPanelStripOf } from './terminalPanelStripOf';
import type { TerminalWorktree } from './terminalWorktrees';
import type { StageAddress } from '../../shared/navigation/stageAddress';

type Params = {
  readonly state: StageAddress &
    Pick<
      AppState,
      | 'terminalTabs'
      | 'sessions'
      | 'archivedSessions'
      | 'sessionProjectMounts'
      | 'projects'
      | 'drawer'
      | 'drawerBack'
      | 'terminalPanelView'
      | 'terminalSelection'
      | 'terminalWorktreeActive'
    >;
  readonly workspaceId: WorkspaceId | null;
};

export type FrontTerminal = {
  readonly tab: TerminalTab;
  readonly worktree: TerminalWorktree;
  readonly place: string;
  readonly isOnScreen: boolean;
};

export const frontTerminalOf = ({ state, workspaceId }: Params): FrontTerminal | null => {
  if (workspaceId === null) {
    return null;
  }
  const groups = terminalGroupsInState({ state, workspaceId });
  const terminals = dockTerminalsOf({ groups });
  const dockId = dockTerminalIdOf({ state });
  const docked =
    dockId === null ? undefined : terminals.find((candidate) => candidate.tab.id === dockId);
  const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
  const view = state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW;
  const panels = terminalPanelsOf({ grid, known: terminals.map((item) => item.tab.id) });
  if (docked !== undefined && panels.length > 1) {
    const strip = terminalPanelStripOf({
      grid,
      view,
      panelKey: view.focused ?? 'terminal',
      terminals,
      selectedId: docked.tab.id,
    });
    const split = terminals.find((candidate) => candidate.tab.id === strip.selectedId);
    if (split !== undefined) {
      return { ...split, isOnScreen: true };
    }
  }
  const shown = shownTerminalOf({
    groups,
    selectedId: null,
    selectedWorktreeKey: docked === undefined ? null : docked.worktree.key,
    focusSessionId: state.currentSessionId,
    storedSelection: state.terminalSelection,
    worktreeActive: state.terminalWorktreeActive,
  });
  if (shown.worktree === null || shown.selected === null) {
    return null;
  }
  const shownKey = shown.worktree.key;
  const group = groups.find((candidate) =>
    candidate.worktrees.some((worktree) => worktree.key === shownKey),
  );
  return {
    tab: shown.selected,
    worktree: shown.worktree,
    place: group?.title ?? '',
    isOnScreen: docked !== undefined,
  };
};
