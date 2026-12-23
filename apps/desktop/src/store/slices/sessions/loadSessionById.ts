import type { Session, SessionId } from '@goodboy/types';
import { getSessionById } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { sessionById } from './sessionIndex';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const loadSessionById = async ({ set, get, sessionId }: Params): Promise<Session | null> => {
  const known = sessionById(get().sessions, sessionId);
  if (known !== undefined) {
    return known;
  }
  const stored = await getSessionById(tauriDatabase, sessionId);
  if (stored === null) {
    return null;
  }
  set((state) =>
    sessionById(state.sessions, sessionId) === undefined
      ? { sessions: [stored, ...state.sessions] }
      : {},
  );
  return stored;
};
