import type { ContextSlot } from '@goodboy/types';
import { PREAMBLE_SLOT_TOTAL_BUDGET, SLOT_BUDGETS } from './budgets';
import { UNKNOWN_VOICES, type NoteVoices } from './noteVoices';
import { shareRoomOf, type SharedRoom } from './shareRoomOf';
import { isSlotKey, SLOT_KEYS, SLOT_LABELS, type SlotKey } from './slots';
import { voicedTextOf } from './voicedTextOf';

export type SharedKey = SlotKey | 'ruled';

const SLOT_PRIORITY = [
  'goal',
  'ruled',
  'decisions',
  'last_output_summary',
  'open_questions',
  'files_touched',
] satisfies ReadonlyArray<SharedKey>;

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly voices?: NoteVoices;
};

const MIN_NOTED_SHARE = 200;

const APP_KEYS: ReadonlyArray<SharedKey> = ['ruled', 'files_touched'];

export const budgetedSlotsOf = ({
  slots,
  voices = UNKNOWN_VOICES,
}: Params): SharedRoom<SharedKey> => {
  const valueOf = new Map<SlotKey, string>();
  for (const slot of slots) {
    if (isSlotKey(slot.key)) {
      valueOf.set(slot.key, slot.value);
    }
  }
  const hasDecisions = (valueOf.get('decisions') ?? '').trim() !== '';
  const ruled = hasDecisions ? (voices.decided?.own ?? '') : '';
  if (hasDecisions && voices.decided !== null) {
    valueOf.set('decisions', voices.decided.noted);
  }
  const ruledShare = Math.min(ruled.length, SLOT_BUDGETS.decisions - MIN_NOTED_SHARE);
  const room = shareRoomOf<SharedKey>({
    parts: SLOT_KEYS.flatMap((key) => [
      ...(key === 'decisions' && ruled !== ''
        ? [
            {
              key: 'ruled' as const,
              title: 'decided by the user',
              value: ruled,
              share: ruledShare,
            },
          ]
        : []),
      {
        key,
        title: SLOT_LABELS[key],
        value: valueOf.get(key) ?? '',
        share: key === 'decisions' ? SLOT_BUDGETS.decisions - ruledShare : SLOT_BUDGETS[key],
        isNewestLast: key === 'files_touched',
      },
    ]),
    order: SLOT_PRIORITY,
    total: PREAMBLE_SLOT_TOTAL_BUDGET,
  });
  return {
    text: voicedTextOf({ parts: room.parts, ownKeys: [...APP_KEYS, ...voices.ownKeys] }),
    parts: room.parts,
  };
};
