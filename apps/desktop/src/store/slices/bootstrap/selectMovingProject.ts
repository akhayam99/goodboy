import type { Project, SessionId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { sessionById } from '../sessions/sessionIndex';

type Params = {
  readonly state: Pick<AppStore, 'sessions' | 'projects' | 'bootstrapPhase'>;
  readonly sessionId: SessionId;
};

export const selectMovingProject = ({ state, sessionId }: Params): Project | null => {
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined) {
    return null;
  }
  for (const project of state.projects) {
    const phase = state.bootstrapPhase[project.id];
    const isOwner =
      phase?.firstLapSessionId === sessionId || phase?.bootstrapSessionId === sessionId;
    if (
      project.workspaceId === session.workspaceId &&
      project.kind === 'repo' &&
      phase?.stage === 'moving' &&
      isOwner
    ) {
      return project;
    }
  }
  return null;
};
