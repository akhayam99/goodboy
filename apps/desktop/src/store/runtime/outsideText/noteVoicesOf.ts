import { renderDecisionsSlot, type NoteVoices } from '@goodboy/core/context';
import type { ContextSlot, SessionDecision, TurnEvent } from '@goodboy/types';
import type { UserEditedSlots } from '../../slices/turn/leadNotes/userEditedSlotKeysOf';
import { decidedVoicesOf } from './decidedVoicesOf';
import { framedTextOf } from './framedTextOf';
import { isGoalOwnOf } from './isGoalOwnOf';
import { outsideGoalOfSlots } from './outsideGoalOfSlots';
import { quotedTextsIn } from './quotedTextsIn';

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly decisions: ReadonlyArray<SessionDecision>;
  readonly edited?: UserEditedSlots;
  readonly events?: ReadonlyArray<TurnEvent>;
  readonly ownGoal?: string;
};

const NOTHING_EDITED: UserEditedSlots = { keys: [], headings: [] };

export const noteVoicesOf = ({
  slots,
  decisions,
  edited = NOTHING_EDITED,
  events = [],
  ownGoal = '',
}: Params): NoteVoices => {
  const said = events.flatMap((event) =>
    event.kind === 'user_text' || event.kind === 'operator_text' ? [event] : [],
  );
  const outside = outsideGoalOfSlots({ slots })?.texts ?? [];
  const texts = [...outside, ...quotedTextsIn({ texts: said.map((event) => event.text) })];
  const goal = slots.find((slot) => slot.key === 'goal')?.value ?? '';
  const isGoalOwn = isGoalOwnOf({
    goal: framedTextOf({ text: goal, texts: outside }).text,
    ownTexts: [
      ownGoal,
      ...said
        .filter((event) => event.kind === 'operator_text' || event.deliveredBy !== 'auto')
        .map((event) => event.text),
    ],
  });
  const { own, noted } = decidedVoicesOf({ decisions, texts });
  return {
    decided:
      decisions.length === 0
        ? null
        : {
            own: renderDecisionsSlot({ ledger: own }),
            noted: renderDecisionsSlot({ ledger: noted }),
          },
    ownKeys: isGoalOwn ? [...edited.keys, 'goal'] : edited.keys,
    ownHeadings: edited.headings,
  };
};
