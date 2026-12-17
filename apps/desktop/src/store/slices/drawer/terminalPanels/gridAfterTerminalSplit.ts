import type { TerminalTabId } from '../../../../shared/types/terminal';
import { TERMINAL_PANEL_KEYS, type DrawerGrid, type TerminalPanelSide } from '../state';
import { gridWithTerminalPanels } from './gridWithTerminalPanels';
import { terminalPanelKeyOf } from './terminalPanelKeyOf';
import { terminalPanelsAfterLayout } from './terminalPanelsAfterLayout';
import { terminalPanelsOf } from './terminalPanelsOf';
import { terminalSplitLayoutOf } from './terminalSplitLayoutOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly shellId: TerminalTabId;
  readonly side: TerminalPanelSide;
  readonly known?: ReadonlyArray<TerminalTabId>;
};

export const gridAfterTerminalSplit = ({
  grid,
  shellId,
  side,
  known,
}: Params): DrawerGrid | null => {
  const scope = known === undefined ? {} : { known };
  const panels = terminalPanelsOf({ grid, ...scope });
  const from = terminalPanelKeyOf({ grid, shellId, ...scope });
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
  const layout = terminalSplitLayoutOf({ grid, panels, from, next, side });
  return gridWithTerminalPanels({
    grid,
    panels:
      layout === null ? ordered : terminalPanelsAfterLayout({ layout, panels: ordered }).panels,
  });
};
