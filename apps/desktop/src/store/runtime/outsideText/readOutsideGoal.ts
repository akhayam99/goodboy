import { listContextSlotsForSession, type Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { outsideGoalOfSlots } from './outsideGoalOfSlots';
import type { OutsideGoal } from './types';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readOutsideGoal = async ({ db, sessionId }: Params): Promise<OutsideGoal | null> =>
  outsideGoalOfSlots({ slots: await listContextSlotsForSession(db, sessionId) });
