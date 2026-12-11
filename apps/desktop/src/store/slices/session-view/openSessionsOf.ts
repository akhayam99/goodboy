import type { Session, SessionId } from '@goodboy/types';
import { sessionsByActivityOf } from './sortAndGroupSessions';

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly pinnedIds: ReadonlyArray<SessionId>;
  readonly lastTurnBySession: Readonly<Record<string, string>>;
};

export const openSessionsOf = ({
  sessions,
  pinnedIds,
  lastTurnBySession,
}: Params): ReadonlyArray<Session> => {
  const pinned = new Set<string>(pinnedIds);
  const open = sessions.filter((session) => !pinned.has(session.id));
  return sessionsByActivityOf({ sessions: open, lastTurnBySession });
};
