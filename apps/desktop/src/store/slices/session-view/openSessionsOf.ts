import type { Session, SessionId, SessionStage } from '@goodboy/types';
import { sessionsByActivityOf } from './sortAndGroupSessions';

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly pinnedIds: ReadonlyArray<SessionId>;
  readonly lastTurnBySession: Readonly<Record<string, string>>;
  readonly stages: Readonly<Record<string, SessionStage>>;
  readonly shownId: string | null;
};

export type OpenSessionLists = {
  readonly open: ReadonlyArray<Session>;
  readonly finished: ReadonlyArray<Session>;
};

export const openSessionsOf = ({
  sessions,
  pinnedIds,
  lastTurnBySession,
  stages,
  shownId,
}: Params): OpenSessionLists => {
  const pinned = new Set<string>(pinnedIds);
  const unpinned = sessions.filter((session) => !pinned.has(session.id));
  const listed = sessionsByActivityOf({ sessions: unpinned, lastTurnBySession });
  const finishedIds = new Set(
    listed
      .filter((session) => stages[session.id] === 'done' && session.id !== shownId)
      .map((session) => session.id),
  );
  return {
    open: listed.filter((session) => !finishedIds.has(session.id)),
    finished: listed.filter((session) => finishedIds.has(session.id)),
  };
};
