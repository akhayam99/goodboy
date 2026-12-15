import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { sessionTitle } from '../../../shared/utils/sessionTitle';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const sessionLabelOf = ({ state, sessionId }: Params): string => {
  const found =
    sessionById(state.sessions, sessionId) ??
    Object.values(state.archivedSessions)
      .flat()
      .find((candidate) => candidate.id === sessionId);
  return found === undefined ? 'a session' : sessionTitle({ session: found });
};
