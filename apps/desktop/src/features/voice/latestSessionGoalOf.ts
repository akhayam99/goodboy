import type { AppStore } from '../../store/store';
import { voiceWorkspaceOf } from './voiceWorkspaceOf';

type Params = {
  readonly state: AppStore;
};

export const latestSessionGoalOf = ({ state }: Params): string | null => {
  const workspaceId = voiceWorkspaceOf({ state });
  let goal: string | null = null;
  let latestAt = '';
  for (const session of state.sessions) {
    const at = session.lastOpenedAt ?? session.updatedAt;
    const isCandidate =
      session.deletedAt == null &&
      (workspaceId === null || session.workspaceId === workspaceId) &&
      session.goal.trim() !== '' &&
      at > latestAt;
    if (isCandidate) {
      goal = session.goal;
      latestAt = at;
    }
  }
  return goal;
};
