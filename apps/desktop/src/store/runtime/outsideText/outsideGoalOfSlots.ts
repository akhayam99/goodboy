import { OUTSIDE_TEXT_SLOT } from '@goodboy/core/context';
import type { ContextSlot } from '@goodboy/types';
import { parseOutsideGoal } from './parseOutsideGoal';
import type { OutsideGoal } from './types';

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

export const outsideGoalOfSlots = ({ slots }: Params): OutsideGoal | null =>
  parseOutsideGoal({ raw: slots.find((slot) => slot.key === OUTSIDE_TEXT_SLOT)?.value });
