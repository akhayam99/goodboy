import { LEAD_LOCKS_SLOT, lockedHeadingsOfSlot, withLockedHeading } from '@goodboy/core/context';
import { addContextSlotListEntry } from '@goodboy/db/add-context-slot-list-entry';
import type { ContextSlot, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import { mergeSlots } from '../../../store/slices/slots/types';

type Params = Readonly<{
  sessionId: SessionId;
  heading: string;
}>;

type UnionParams = Readonly<{
  first: string;
  second: string;
}>;

const lockUnionOf = ({ first, second }: UnionParams): string =>
  lockedHeadingsOfSlot({ value: second }).reduce(
    (value, heading) => withLockedHeading({ value, heading }),
    lockedHeadingsOfSlot({ value: first }).join(','),
  );

type SlotsParams = Readonly<{
  slots: ReadonlyArray<ContextSlot>;
}>;

const storedLocksOf = ({ slots }: SlotsParams): string =>
  slots.find((slot) => slot.key === LEAD_LOCKS_SLOT)?.value ?? '';

export const lockLeadHeading = async ({ sessionId, heading }: Params): Promise<void> => {
  const current = storedLocksOf({ slots: useAppStore.getState().sessionSlots[sessionId] ?? [] });
  if (lockedHeadingsOfSlot({ value: current }).includes(heading)) {
    return;
  }
  const persisted = await addContextSlotListEntry({
    db: tauriDatabase,
    sessionId,
    key: LEAD_LOCKS_SLOT,
    entry: heading,
  });
  useAppStore.setState((state) => {
    const slots = state.sessionSlots[sessionId] ?? [];
    const next: ContextSlot = {
      key: LEAD_LOCKS_SLOT,
      value: lockUnionOf({ first: storedLocksOf({ slots }), second: persisted }),
      enabled: true,
    };
    return { sessionSlots: { ...state.sessionSlots, [sessionId]: mergeSlots(slots, next) } };
  });
};
