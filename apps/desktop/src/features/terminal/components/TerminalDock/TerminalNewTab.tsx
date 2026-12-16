import { useContext } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { DockCellContext, IconButton } from '@goodboy/ui';
import { terminalPanelKeyFrom } from '../../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { openShellInPanel } from '../../openShellInPanel';

export const TerminalNewTab = () => {
  const cellKey = useContext(DockCellContext);
  const panelKey = (cellKey === null ? null : terminalPanelKeyFrom({ key: cellKey })) ?? 'terminal';
  return (
    <IconButton
      icon={Plus}
      label="New terminal"
      shortcut={panelKey === 'terminal' ? 'terminal.newTab' : undefined}
      size="sm"
      variant="ghost"
      tooltipSide="top"
      onClick={() => openShellInPanel({ panelKey })}
    />
  );
};
