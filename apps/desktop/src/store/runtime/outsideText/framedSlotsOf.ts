import type { ContextSlot } from '@goodboy/types';
import { framedTextOf } from './framedTextOf';
import { outsideGoalOfSlots } from './outsideGoalOfSlots';

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

export const framedSlotsOf = ({ slots }: Params): ReadonlyArray<ContextSlot> => {
  const outside = outsideGoalOfSlots({ slots });
  if (outside === null || outside.texts.length === 0) {
    return slots;
  }
  return slots.map((slot) =>
    slot.key === 'goal'
      ? { ...slot, value: framedTextOf({ text: slot.value, texts: outside.texts }).text }
      : slot,
  );
};
