import { useContext, useMemo } from 'react';
import { DockCellContext } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import {
  EMPTY_DRAWER_GRID,
  EMPTY_TERMINAL_PANEL_VIEW,
  type TerminalPanelKey,
} from '../../../../store/slices/drawer/state';
import { terminalPanelKeyFrom } from '../../../../store/slices/drawer/terminalPanels/terminalPanelEntryOf';
import { terminalPanelStripOf } from '../../terminalPanelStripOf';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { useAppStore } from '../../../../store';
import { useTerminalPorts } from '../useTerminalPorts';
import { dockTerminalIdOf } from '../../dockTerminalIdOf';
import { dockTerminalsOf, type DockTerminal } from '../../dockTerminalsOf';
import type { TerminalExit } from '../../TerminalExit';
import { showSelectedTerminal } from '../../showSelectedTerminal';
import { useTerminalStudioModel } from '../useTerminalStudioModel';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type RenameParams = {
  readonly tab: TerminalTab;
  readonly title: string;
};

export type TerminalDockTabs = {
  readonly terminals: ReadonlyArray<DockTerminal>;
  readonly selectedId: TerminalTabId | null;
  readonly panelKey: TerminalPanelKey;
  readonly knownIds: ReadonlyArray<TerminalTabId>;
  readonly pageSessionId: SessionId | null;
  readonly busyIds: ReadonlySet<string>;
  readonly exits: ReadonlyMap<string, TerminalExit>;
  readonly ports: ReadonlyMap<string, ReadonlyArray<number>>;
  readonly commandOf: (tab: TerminalTab) => string | null;
  readonly renameTab: (params: RenameParams) => Promise<void>;
  readonly restartTab: (tab: TerminalTab) => void;
};

export const useTerminalDockTabs = ({ workspaceId }: Params): TerminalDockTabs => {
  const globalSelectedId = useAppStore((state) => dockTerminalIdOf({ state }));
  const cellKey = useContext(DockCellContext);
  const panelKey = (cellKey === null ? null : terminalPanelKeyFrom({ key: cellKey })) ?? 'terminal';
  const grid = useAppStore((state) => state.drawerGrid ?? EMPTY_DRAWER_GRID);
  const view = useAppStore((state) => state.terminalPanelView ?? EMPTY_TERMINAL_PANEL_VIEW);
  const pageSessionId = useAppStore((state) => state.currentSessionId);
  const model = useTerminalStudioModel({
    workspaceId,
    selectedId: null,
    selectedWorktreeKey: null,
    focusSessionId: pageSessionId,
    onSelect: showSelectedTerminal,
  });
  const all = useMemo(() => dockTerminalsOf({ groups: model.groups }), [model.groups]);
  const strip = useMemo(
    () =>
      terminalPanelStripOf({ grid, view, panelKey, terminals: all, selectedId: globalSelectedId }),
    [grid, view, panelKey, all, globalSelectedId],
  );
  const knownIds = useMemo(() => all.map((item) => item.tab.id), [all]);
  const { terminals, selectedId } = strip;
  const ports = useTerminalPorts({ isEnabled: terminals.length > 0 });
  return {
    terminals,
    selectedId,
    panelKey,
    knownIds,
    pageSessionId,
    busyIds: model.busyIds,
    exits: model.exits,
    ports,
    commandOf: model.commandOf,
    renameTab: model.renameTab,
    restartTab: model.restartTab,
  };
};
