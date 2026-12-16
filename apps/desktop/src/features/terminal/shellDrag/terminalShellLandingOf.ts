import { dockLandingProbe } from '@goodboy/ui/drop-marks';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { useAppStore } from '../../../store';
import { tabGroupsOf } from '../../../store/slices/drawer/dockTabs/tabGroupsOf';
import {
  EMPTY_DRAWER_GRID,
  TERMINAL_PANEL_KEYS,
  type TerminalPanelKey,
  type TerminalPanelSide,
} from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { terminalSplitLayoutOf } from '../../../store/slices/drawer/terminalPanels/terminalSplitLayoutOf';
import type { TerminalShellLanding } from './terminalShellTargetsOf';

type Params = {
  readonly from: TerminalPanelKey;
  readonly side: TerminalPanelSide;
  readonly known: ReadonlyArray<TerminalTabId>;
};

const REFUSED: TerminalShellLanding = { isFitting: false, rect: null };

export const terminalShellLandingOf = ({ from, side, known }: Params): TerminalShellLanding => {
  const grid = useAppStore.getState().drawerGrid ?? EMPTY_DRAWER_GRID;
  const panels = terminalPanelsOf({ grid, known });
  const next = TERMINAL_PANEL_KEYS.find((key) => !panels.some((panel) => panel.key === key));
  if (next === undefined) {
    return REFUSED;
  }
  const layout = terminalSplitLayoutOf({ grid, panels, from, next, side });
  if (layout === null) {
    return REFUSED;
  }
  return dockLandingProbe.landingOf({
    columns: layout,
    groups: tabGroupsOf({ tabs: grid.tabs }),
    key: next,
  });
};
