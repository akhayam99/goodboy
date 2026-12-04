import { LEAD_LOCKS_SLOT, lockedHeadingsOfSlot, withLockedHeading } from '@goodboy/core/context';
import { upsertContextSlot } from '@goodboy/db';
import type { ContextSlot, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import { mergeSlots } from '../../../store/slices/slots/types';

type Params = Readonly<{
  sessionId: SessionId;
  heading: string;
}>;

export const lockLeadHeading = async ({ sessionId, heading }: Params): Promise<void> => {
  const current =
    (useAppStore.getState().sessionSlots[sessionId] ?? []).find(
      (slot) => slot.key === LEAD_LOCKS_SLOT,
    )?.value ?? '';
  if (lockedHeadingsOfSlot({ value: current }).includes(heading)) {
    return;
  }
  const next: ContextSlot = {
    key: LEAD_LOCKS_SLOT,
    value: withLockedHeading({ value: current, heading }),
    enabled: true,
  };
  await upsertContextSlot(tauriDatabase, sessionId, next, 'user');
  useAppStore.setState((state) => ({
    sessionSlots: {
      ...state.sessionSlots,
      [sessionId]: mergeSlots(state.sessionSlots[sessionId] ?? [], next),
    },
  }));
};
