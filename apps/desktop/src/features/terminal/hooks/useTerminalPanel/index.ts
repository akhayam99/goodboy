import { useContext } from 'react';
import { DockCellContext } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { EMPTY_DRAWER_GRID } from '../../../../store/slices/drawer/state';
import { terminalPanelKeyFrom } from '../../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { terminalPanelsOf } from '../../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { terminalPanelNameOf } from '../../terminalPanelNameOf';

type TerminalPanel = {
  readonly name: string;
  readonly isFocused: boolean;
  readonly hasOwnShell: boolean;
};

export const useTerminalPanel = (): TerminalPanel => {
  const cellKey = useContext(DockCellContext);
  const key = (cellKey === null ? null : terminalPanelKeyFrom({ key: cellKey })) ?? 'terminal';
  const isFocused = useAppStore(
    (state) => (state.terminalPanelView?.focused ?? 'terminal') === (cellKey ?? 'terminal'),
  );
  const isSplit = useAppStore(
    (state) => terminalPanelsOf({ grid: state.drawerGrid ?? EMPTY_DRAWER_GRID }).length > 1,
  );
  return {
    name: terminalPanelNameOf({ key }),
    isFocused,
    hasOwnShell: key !== 'terminal' || isSplit,
  };
};
