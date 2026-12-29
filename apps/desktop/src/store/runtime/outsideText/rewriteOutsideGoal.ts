import { hasSessionExternalTask, listContextSlotsForSession } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { editedOutsideGoalOf } from './editedOutsideGoalOf';
import { outsideGoalOfSlots } from './outsideGoalOfSlots';
import type { OutsideGoal } from './types';
import { writeOutsideGoal } from './writeOutsideGoal';

type Params = {
  readonly sessionId: SessionId;
  readonly goal: string;
};

type Rewritten = {
  readonly before: OutsideGoal | null;
  readonly after: OutsideGoal;
};

export const rewriteOutsideGoal = async ({ sessionId, goal }: Params): Promise<Rewritten> => {
  const [slots, hasLinkedTask] = await Promise.all([
    listContextSlotsForSession(tauriDatabase, sessionId),
    hasSessionExternalTask({ db: tauriDatabase, sessionId }),
  ]);
  const before = outsideGoalOfSlots({ slots });
  const after = editedOutsideGoalOf({
    outside: before,
    previous: slots.find((slot) => slot.key === 'goal')?.value ?? '',
    next: goal,
    hasLinkedTask,
  });
  await writeOutsideGoal({ sessionId, outside: after });
  return { before, after };
};
