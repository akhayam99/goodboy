import { upsertContextSlot } from '@goodboy/db';
import type { ContextSlot, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';
import { useAppStore } from '../../store';
import { mergeSlots } from '../../store/slices/slots/types';

type Params = Readonly<{
  sessionId: SessionId;
  goal: string;
}>;

export const keepNewGoal = async ({ sessionId, goal }: Params): Promise<void> => {
  const previous = (useAppStore.getState().sessionSlots[sessionId] ?? []).find(
    (slot) => slot.key === 'goal',
  );
  const next: ContextSlot = { key: 'goal', value: goal, enabled: previous?.enabled ?? true };
  await upsertContextSlot(tauriDatabase, sessionId, next, 'summarizer');
  useAppStore.setState((state) => ({
    sessionSlots: {
      ...state.sessionSlots,
      [sessionId]: mergeSlots(state.sessionSlots[sessionId] ?? [], next),
    },
    dismissedNewGoals: { ...state.dismissedNewGoals, [sessionId]: goal },
  }));
};
