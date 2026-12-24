import type { WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { dockTerminalsOf, type DockTerminal } from './dockTerminalsOf';
import { terminalGroupsInState } from './terminalGroupsInState';

type Params = {
  readonly state: Pick<
    AppState,
    'terminalTabs' | 'sessions' | 'archivedSessions' | 'sessionProjectMounts' | 'projects'
  >;
  readonly workspaceId: WorkspaceId;
};

export const dockTerminalsInState = ({ state, workspaceId }: Params): ReadonlyArray<DockTerminal> =>
  dockTerminalsOf({ groups: terminalGroupsInState({ state, workspaceId }) });
