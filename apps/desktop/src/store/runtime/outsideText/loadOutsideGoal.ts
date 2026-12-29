import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { outsideGoalOfSlots } from './outsideGoalOfSlots';
import type { OutsideGoal } from './types';

type Params = {
  readonly get: () => Pick<AppStore, 'ensureSessionSlots' | 'sessionSlotsLoad'>;
  readonly sessionId: SessionId;
};

export const loadOutsideGoal = async ({ get, sessionId }: Params): Promise<OutsideGoal | null> => {
  const slots = await get().ensureSessionSlots(sessionId);
  if (get().sessionSlotsLoad[sessionId] === 'failed') {
    throw new Error("Couldn't read the goal of this session");
  }
  return outsideGoalOfSlots({ slots });
};
