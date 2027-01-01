import {
  budgetedSlotsOf,
  isSlotKey,
  leadNotesOf,
  type SentPart,
  type NoteVoices,
  type SlotKey,
} from '@goodboy/core/context';
import type { ContextSlot } from '@goodboy/types';

const SHARED_HEAD =
  '## shared context (already loaded by orchestrator, do not re-derive)\n' as const;

type Params = Readonly<{
  slots: ReadonlyArray<ContextSlot>;
  slotFilter?: ReadonlyArray<SlotKey> | undefined;
  isLead?: boolean;
  voices?: NoteVoices;
}>;

export type SharedContext = Readonly<{
  text: string;
  parts: ReadonlyArray<SentPart>;
}>;

const NOTHING: SharedContext = { text: '', parts: [] };

export const sharedContextOf = ({
  slots,
  slotFilter,
  isLead = false,
  voices,
}: Params): SharedContext => {
  const sent = slots.filter(
    (slot) =>
      slot.enabled !== false &&
      isSlotKey(slot.key) &&
      (slotFilter === undefined || slotFilter.includes(slot.key)),
  );
  if (isLead) {
    return sent.some((slot) => slot.value.trim() !== '')
      ? leadNotesOf({ slots: sent, ...(voices !== undefined && { voices }) })
      : NOTHING;
  }
  if (sent.length === 0) {
    return NOTHING;
  }
  const { text, parts } = budgetedSlotsOf({
    slots: sent,
    ...(voices !== undefined && { voices }),
  });
  return { text: `${SHARED_HEAD}${text}`, parts };
};
