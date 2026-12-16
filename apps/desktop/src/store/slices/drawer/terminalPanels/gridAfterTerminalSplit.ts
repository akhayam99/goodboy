import type { TerminalTabId } from '../../../../shared/types/terminal';
import { TERMINAL_PANEL_KEYS, type DrawerGrid, type TerminalPanelSide } from '../state';
import { gridWithTerminalPanels } from './gridWithTerminalPanels';
import { terminalPanelKeyOf } from './terminalPanelKeyOf';
import { terminalPanelsOf } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly shellId: TerminalTabId;
  readonly side: TerminalPanelSide;
};

export const gridAfterTerminalSplit = ({ grid, shellId, side }: Params): DrawerGrid | null => {
  const panels = terminalPanelsOf({ grid });
  const from = terminalPanelKeyOf({ grid, shellId });
  const next = TERMINAL_PANEL_KEYS.find((key) => !panels.some((panel) => panel.key === key));
  if (from === null || next === undefined) {
    return null;
  }
  const source = panels.find((panel) => panel.key === from);
  if (from !== 'terminal' && source?.shells.length === 1) {
    return null;
  }
  const kept = panels.map((panel) => ({
    ...panel,
    shells: panel.shells.filter((id) => id !== shellId),
  }));
  const ordered = [...kept, { key: next, shells: [shellId], side }].sort(
    (a, b) => TERMINAL_PANEL_KEYS.indexOf(a.key) - TERMINAL_PANEL_KEYS.indexOf(b.key),
  );
  return gridWithTerminalPanels({ grid, panels: ordered });
};
