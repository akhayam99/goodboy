import type { ContextSlot } from '@goodboy/types';
import { PREAMBLE_SLOT_TOTAL_BUDGET, SLOT_BUDGETS } from './budgets';
import { shareRoomOf, type SharedRoom } from './shareRoomOf';
import { isSlotKey, SLOT_KEYS, SLOT_LABELS, type SlotKey } from './slots';

const SLOT_PRIORITY = [
  'goal',
  'decisions',
  'last_output_summary',
  'open_questions',
  'files_touched',
] satisfies ReadonlyArray<SlotKey>;

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

export const budgetedSlotsOf = ({ slots }: Params): SharedRoom<SlotKey> => {
  const valueOf = new Map<SlotKey, string>();
  for (const slot of slots) {
    if (isSlotKey(slot.key)) {
      valueOf.set(slot.key, slot.value);
    }
  }
  return shareRoomOf({
    parts: SLOT_KEYS.map((key) => ({
      key,
      title: SLOT_LABELS[key],
      value: valueOf.get(key) ?? '',
      share: SLOT_BUDGETS[key],
      isNewestLast: key === 'files_touched',
    })),
    order: SLOT_PRIORITY,
    total: PREAMBLE_SLOT_TOTAL_BUDGET,
  });
};
