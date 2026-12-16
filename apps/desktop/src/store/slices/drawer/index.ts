import { announceDockFold } from './dockGridMemory/announceDockFold';
import { clearDrawer } from './clearDrawer';
import { closeDrawer } from './closeDrawer';
import { closeDrawerEntry } from './closeDrawerEntry';
import { focusDrawerPanel } from './focusDrawerPanel';
import { maximizeDock } from './dockMaximize/maximizeDock';
import { moveDockPanel } from './moveDockPanel';
import { resetDockGrid } from './dockGridMemory/resetDockGrid';
import { openDockTool } from './openDockTool';
import { openDrawer } from './openDrawer';
import { recallDockGrid } from './dockGridMemory/recallDockGrid';
import { rememberDockGrid } from './dockGridMemory/rememberDockGrid';
import { resizeDockBottom } from './resizeDockBottom';
import { resizeDockColumn } from './resizeDockColumn';
import { resizeDockRow } from './resizeDockRow';
import { restoreDock } from './dockMaximize/restoreDock';
import { closeTerminalPanel } from './terminalPanels/closeTerminalPanel';
import { focusTerminalPanel } from './terminalPanels/focusTerminalPanel';
import { joinTerminalShell } from './terminalPanels/joinTerminalShell';
import { selectTerminalPanelShell } from './terminalPanels/selectTerminalPanelShell';
import { splitTerminalShell } from './terminalPanels/splitTerminalShell';
import { toggleDrawer } from './toggleDrawer';
import type { SliceDeps } from '../../slice-types';

export const createDrawerSlice = ({ set, get }: SliceDeps) => {
  return {
    openDockTool: openDockTool({ set, get }),
    openDrawer: openDrawer(set),
    announceDockFold: announceDockFold({ set, get }),
    closeDrawer: closeDrawer(set),
    closeDrawerEntry: closeDrawerEntry({ set }),
    clearDrawer: clearDrawer({ set }),
    focusDrawerPanel: focusDrawerPanel({ set }),
    toggleDrawer: toggleDrawer(get),
    resizeDockBottom: resizeDockBottom({ set }),
    resizeDockColumn: resizeDockColumn({ set }),
    resizeDockRow: resizeDockRow({ set }),
    maximizeDock: maximizeDock({ set }),
    restoreDock: restoreDock({ set }),
    moveDockPanel: moveDockPanel({ set, get }),
    splitTerminalShell: splitTerminalShell({ set, get }),
    joinTerminalShell: joinTerminalShell({ set, get }),
    closeTerminalPanel: closeTerminalPanel({ set, get }),
    focusTerminalPanel: focusTerminalPanel({ set }),
    selectTerminalPanelShell: selectTerminalPanelShell({ set }),
    resetDockGrid: resetDockGrid({ set, get }),
    recallDockGrid: recallDockGrid({ set, get }),
    rememberDockGrid: rememberDockGrid({ get }),
  };
};
