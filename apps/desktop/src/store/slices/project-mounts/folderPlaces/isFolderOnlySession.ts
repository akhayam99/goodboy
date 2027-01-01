import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../../types';
import { historyCandidatesOf } from '../inPlaceFoldersOf';

type Params = {
  readonly state: Pick<
    AppState,
    'sessions' | 'projects' | 'sessionProjectMounts' | 'sessionMounts'
  >;
  readonly sessionId: SessionId;
};

export const isFolderOnlySession = ({ state, sessionId }: Params): boolean => {
  const hasMount =
    (state.sessionProjectMounts[sessionId] ?? []).length > 0 ||
    (state.sessionMounts[sessionId] ?? []).length > 0;
  if (hasMount) {
    return false;
  }
  const projects = historyCandidatesOf({ state, sessionId });
  return projects.length > 0 && projects.every((project) => project.kind === 'folder');
};
