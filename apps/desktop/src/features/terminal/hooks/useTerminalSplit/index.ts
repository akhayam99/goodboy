import { useContext, useMemo } from 'react';
import { DockCellContext } from '@goodboy/ui';
import type { TerminalTab } from '../../../../shared/types/terminal';
import { useAppStore } from '../../../../store';
import { EMPTY_DRAWER_GRID } from '../../../../store/slices/drawer/state';
import { terminalPanelKeyFrom } from '../../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { terminalPanelsOf } from '../../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import type { DockTerminal } from '../../dockTerminalsOf';
import { terminalSplitOf, type TerminalSplit } from '../../terminalSplitOf';

type Params = {
  readonly tab: TerminalTab | null;
  readonly terminals: ReadonlyArray<DockTerminal>;
};

export const useTerminalSplit = ({ tab, terminals }: Params): TerminalSplit | null => {
  const cellKey = useContext(DockCellContext);
  const grid = useAppStore((state) => state.drawerGrid ?? EMPTY_DRAWER_GRID);
  const panelKey = (cellKey === null ? null : terminalPanelKeyFrom({ key: cellKey })) ?? 'terminal';
  return useMemo(() => {
    if (tab === null) {
      return null;
    }
    const known = terminals.map((item) => item.tab.id);
    const panels = terminalPanelsOf({ grid, known });
    const shellCount =
      panels.find((panel) => panel.key === panelKey)?.shells.length ?? known.length;
    return terminalSplitOf({
      tab,
      panelKey,
      panelCount: Math.max(panels.length, 1),
      shellCount,
      known,
    });
  }, [grid, panelKey, terminals, tab]);
};
