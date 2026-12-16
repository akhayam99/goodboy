import { projectById } from '../../store/slices/projects/projectIndex';
import type { AppStore } from '../../store/store';
import { latestSessionOf } from './latestSessionOf';

type Params = {
  readonly state: AppStore;
};

export const latestProjectNameOf = ({ state }: Params): string | null => {
  const session = latestSessionOf({ state });
  if (session === null) {
    return null;
  }
  const projectId = session.activeProjectId ?? state.sessionActiveProject[session.id] ?? null;
  return projectById(state.projects, projectId)?.name ?? null;
};
