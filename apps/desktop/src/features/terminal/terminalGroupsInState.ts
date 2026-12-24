import type { WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { terminalGroups, type TerminalGroup } from './terminalWorktrees';

type Params = {
  readonly state: Pick<
    AppState,
    'terminalTabs' | 'sessions' | 'archivedSessions' | 'sessionProjectMounts' | 'projects'
  >;
  readonly workspaceId: WorkspaceId;
};

export const terminalGroupsInState = ({
  state,
  workspaceId,
}: Params): ReadonlyArray<TerminalGroup> => {
  const archivedSessions = state.archivedSessions[workspaceId] ?? [];
  const mountsBySession = Object.fromEntries(
    [...state.sessions, ...archivedSessions]
      .filter((session) => session.workspaceId === workspaceId)
      .map((session) => [session.id, state.sessionProjectMounts[session.id] ?? []]),
  );
  return terminalGroups({
    workspaceId,
    terminalTabs: state.terminalTabs,
    sessions: state.sessions,
    archivedSessions,
    mountsBySession,
    projects: state.projects,
  });
};
