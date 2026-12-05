import { useMemo } from 'react';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { useAppStore } from '../../../../store';
import { useTerminalPorts } from '../../../monitoring/useTerminalPorts';
import { dockTerminalIdOf } from '../../dockTerminalIdOf';
import { dockTerminalsOf, type DockTerminal } from '../../dockTerminalsOf';
import type { TerminalExit } from '../../terminalActivityOf';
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
  readonly pageSessionId: SessionId | null;
  readonly busyIds: ReadonlySet<string>;
  readonly exits: ReadonlyMap<string, TerminalExit>;
  readonly ports: ReadonlyMap<string, ReadonlyArray<number>>;
  readonly commandOf: (tab: TerminalTab) => string | null;
  readonly renameTab: (params: RenameParams) => Promise<void>;
  readonly restartTab: (tab: TerminalTab) => void;
};

export const useTerminalDockTabs = ({ workspaceId }: Params): TerminalDockTabs => {
  const selectedId = useAppStore((state) => dockTerminalIdOf({ state }));
  const pageSessionId = useAppStore((state) => state.currentSessionId);
  const model = useTerminalStudioModel({
    workspaceId,
    selectedId: null,
    selectedWorktreeKey: null,
    focusSessionId: pageSessionId,
    scope: 'session',
    onSelect: showSelectedTerminal,
  });
  const terminals = useMemo(() => dockTerminalsOf({ groups: model.groups }), [model.groups]);
  const ports = useTerminalPorts({ isEnabled: terminals.length > 0 });
  return {
    terminals,
    selectedId,
    pageSessionId,
    busyIds: model.busyIds,
    exits: model.exits,
    ports,
    commandOf: model.commandOf,
    renameTab: model.renameTab,
    restartTab: model.restartTab,
  };
};
