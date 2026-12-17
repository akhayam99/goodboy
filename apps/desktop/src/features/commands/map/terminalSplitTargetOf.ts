import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import {
  EMPTY_DRAWER_GRID,
  TERMINAL_PANEL_KEYS,
  EMPTY_TERMINAL_PANEL_VIEW,
  type TerminalPanelKey,
} from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import type { AppStore } from '../../../store/store';
import { dockTerminalsInState } from '../../terminal/dockTerminalsInState';
import { terminalPanelStripOf } from '../../terminal/terminalPanelStripOf';
import { terminalTabOf } from './terminalTabOf';

type Params = {
  readonly state: AppStore;
  readonly tabId: TerminalTabId;
};

export type TerminalSplitTarget =
  | {
      readonly isReady: true;
      readonly tab: TerminalTab;
      readonly label: string;
      readonly panelKey: TerminalPanelKey;
      readonly known: ReadonlyArray<TerminalTabId>;
    }
  | { readonly isReady: false; readonly reason: string };

const NO_SHELL = 'No shell is focused. Click the shell you want to split, then say it again.';
const ALONE = 'This shell is alone in its panel. Open a second shell, then split.';
const NO_ROOM = 'The Terminal has no room for another panel.';

export const terminalSplitTargetOf = ({ state, tabId }: Params): TerminalSplitTarget => {
  const found = terminalTabOf({ state, tabId });
  const { currentWorkspaceId: workspaceId } = state;
  if (found === null || workspaceId === null) {
    return { isReady: false, reason: NO_SHELL };
  }
  const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
  const terminals = dockTerminalsInState({ state, workspaceId });
  const known = terminals.map((item) => item.tab.id);
  const panels = terminalPanelsOf({ grid, known });
  const panel = panels.find((candidate) => candidate.shells.includes(found.tab.id));
  if (panel === undefined) {
    return { isReady: false, reason: NO_SHELL };
  }
  const strip = terminalPanelStripOf({
    grid,
    view: state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW,
    panelKey: panel.key,
    terminals,
    selectedId: found.tab.id,
  });
  if (strip.terminals.length < 2) {
    return { isReady: false, reason: ALONE };
  }
  if (panels.length >= TERMINAL_PANEL_KEYS.length) {
    return { isReady: false, reason: NO_ROOM };
  }
  return {
    isReady: true,
    tab: found.tab,
    label: found.label,
    panelKey: panel.key,
    known,
  };
};
