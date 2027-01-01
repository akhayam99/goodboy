import type { ContextSlot, SessionDecision } from '@goodboy/types';
import { framedSlotsOf } from '../../../../store/runtime/outsideText/framedSlotsOf';
import { noteVoicesOf } from '../../../../store/runtime/outsideText/noteVoicesOf';
import { sharedContextOf } from '../../../../store/slices/turn/sharedContext/sharedContextOf';
import { shownTokensOf } from '../../../../shared/utils/shownTokensOf';
import type { ContextReader } from './contextReadersOf';
import { contextPartKeyOf, type ContextPartKey } from './contextPartKeyOf';

export type ContextRead = {
  readonly tokens: number;
  readonly sent: ReadonlySet<ContextPartKey>;
  readonly leftOut: Readonly<Record<ContextPartKey, ReadonlyArray<string>>>;
};

type Params = {
  readonly reader: ContextReader;
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly decisions?: ReadonlyArray<SessionDecision>;
};

type KeyParams = {
  readonly key: ContextPartKey;
};

export const contextReadOf = ({ reader, slots, decisions = [] }: Params): ContextRead => {
  const { text, parts } = sharedContextOf({
    slots: framedSlotsOf({ slots }),
    slotFilter: reader.slots,
    isLead: reader.isLead,
    voices: noteVoicesOf({
      slots,
      decisions,
      ownGoal: slots.find((slot) => slot.key === 'goal')?.value ?? '',
    }),
  });
  const leftOutOf = ({ key }: KeyParams): ReadonlyArray<string> =>
    parts
      .filter((part) => contextPartKeyOf({ key: part.key }) === key)
      .flatMap((part) => part.leftOut)
      .filter((line) => line.trim() !== '');
  return {
    tokens: shownTokensOf({ text }),
    sent: new Set(
      reader.slots.map((key) => contextPartKeyOf({ key })).filter((key) => key !== null),
    ),
    leftOut: {
      goal: leftOutOf({ key: 'goal' }),
      where: leftOutOf({ key: 'where' }),
      decisions: leftOutOf({ key: 'decisions' }),
      files: leftOutOf({ key: 'files' }),
      questions: leftOutOf({ key: 'questions' }),
    },
  };
};
