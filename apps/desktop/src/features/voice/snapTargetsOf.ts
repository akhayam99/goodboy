import type { AppStore } from '../../store/store';

type Params = {
  readonly state: AppStore;
};

export const snapTargetsOf = ({ state }: Params): ReadonlyArray<string> => {
  const projects = state.projects
    .filter((project) => project.workspaceId === state.currentWorkspaceId)
    .map((project) => project.name);
  const branches = state.sessions
    .filter(
      (session) =>
        session.workspaceId === state.currentWorkspaceId && session.deletedAt === undefined,
    )
    .flatMap((session) => state.sessionPhaseRuns[session.id] ?? [])
    .map((agent) => agent.branch?.trim() ?? '')
    .filter((branch) => branch.length > 0);
  return [...new Set([...projects, ...branches])];
};
