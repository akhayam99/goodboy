import type { DrawerGrid, TerminalPanelKey } from '../state';
import { gridWithTerminalPanels } from './gridWithTerminalPanels';
import { terminalPanelsOf } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly panelKey: TerminalPanelKey;
};

export const gridAfterTerminalPanelClose = ({ grid, panelKey }: Params): DrawerGrid | null => {
  const panels = terminalPanelsOf({ grid });
  const closing = panels.find((panel) => panel.key === panelKey);
  if (closing === undefined || panelKey === 'terminal') {
    return null;
  }
  const next = panels
    .filter((panel) => panel.key !== panelKey)
    .map((panel, position) =>
      position === 0 ? { ...panel, shells: [...panel.shells, ...closing.shells] } : panel,
    );
  return gridWithTerminalPanels({ grid, panels: next });
};
