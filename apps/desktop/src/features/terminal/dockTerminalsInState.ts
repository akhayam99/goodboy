import type { WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { dockTerminalsOf, type DockTerminal } from './dockTerminalsOf';
import { terminalGroups } from './terminalWorktrees';

type Params = {
  readonly state: Pick<
    AppState,
    'terminalTabs' | 'sessions' | 'archivedSessions' | 'sessionProjectMounts' | 'projects'
  >;
  readonly workspaceId: WorkspaceId;
};

export const dockTerminalsInState = ({
  state,
  workspaceId,
}: Params): ReadonlyArray<DockTerminal> => {
  const archivedSessions = state.archivedSessions[workspaceId] ?? [];
  const mountsBySession = Object.fromEntries(
    [...state.sessions, ...archivedSessions]
      .filter((session) => session.workspaceId === workspaceId)
      .map((session) => [session.id, state.sessionProjectMounts[session.id] ?? []]),
  );
  return dockTerminalsOf({
    groups: terminalGroups({
      workspaceId,
      terminalTabs: state.terminalTabs,
      sessions: state.sessions,
      archivedSessions,
      mountsBySession,
      projects: state.projects,
    }),
  });
};
