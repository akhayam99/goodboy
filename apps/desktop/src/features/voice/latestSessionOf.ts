import type { Session } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { voiceWorkspaceOf } from './voiceWorkspaceOf';

type Params = {
  readonly state: AppStore;
};

export const latestSessionOf = ({ state }: Params): Session | null => {
  const workspaceId = voiceWorkspaceOf({ state });
  let latest: Session | null = null;
  let latestAt = '';
  for (const session of state.sessions) {
    const at = session.lastOpenedAt ?? session.updatedAt;
    const isCandidate =
      session.deletedAt == null &&
      (workspaceId === null || session.workspaceId === workspaceId) &&
      session.goal.trim() !== '' &&
      at > latestAt;
    if (isCandidate) {
      latest = session;
      latestAt = at;
    }
  }
  return latest;
};
