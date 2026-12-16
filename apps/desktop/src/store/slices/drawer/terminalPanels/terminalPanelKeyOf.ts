import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { DrawerGrid, TerminalPanelKey } from '../state';
import { terminalPanelsOf } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly shellId: TerminalTabId;
};

export const terminalPanelKeyOf = ({ grid, shellId }: Params): TerminalPanelKey | null => {
  const panels = terminalPanelsOf({ grid });
  if (panels.length === 0) {
    return null;
  }
  return panels.find((panel) => panel.shells.includes(shellId))?.key ?? 'terminal';
};
