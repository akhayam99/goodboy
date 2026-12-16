import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { DrawerGrid, TerminalPanelKey } from '../state';
import { terminalPanelsOf } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly shellId: TerminalTabId;
  readonly known?: ReadonlyArray<TerminalTabId>;
};

export const terminalPanelKeyOf = ({ grid, shellId, known }: Params): TerminalPanelKey | null => {
  const panels = terminalPanelsOf({ grid, ...(known === undefined ? {} : { known }) });
  if (panels.length === 0) {
    return null;
  }
  return panels.find((panel) => panel.shells.includes(shellId))?.key ?? 'terminal';
};
