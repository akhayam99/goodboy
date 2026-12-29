import { getSessionById, hasSessionExternalTask, type Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { ownGoalOf } from './ownGoalOf';
import { readOutsideGoal } from './readOutsideGoal';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readOwnGoal = async ({ db, sessionId }: Params): Promise<string> => {
  const [session, outside, hasLinkedTask] = await Promise.all([
    getSessionById(db, sessionId),
    readOutsideGoal({ db, sessionId }),
    hasSessionExternalTask({ db, sessionId }),
  ]);
  return ownGoalOf({ goal: session?.goal ?? '', outside, hasLinkedTask });
};
