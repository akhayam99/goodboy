import type { ContextSlot } from '@goodboy/types';
import { PREAMBLE_SLOT_TOTAL_BUDGET, SLOT_BUDGETS } from './budgets';
import { isSlotKey, SLOT_KEYS, SLOT_LABELS, type SlotKey } from './slots';

const EMPTY_PLACEHOLDER = '·';
const CUT_MARK = '\n- ...';

const SLOT_PRIORITY = [
  'goal',
  'decisions',
  'last_output_summary',
  'open_questions',
  'files_touched',
] satisfies ReadonlyArray<SlotKey>;

export type SentPart = {
  readonly key: SlotKey;
  readonly text: string;
  readonly sent: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

type PartParams = {
  readonly key: SlotKey;
  readonly value: string;
  readonly room: number;
};

type SectionParams = {
  readonly key: SlotKey;
  readonly body: string;
};

type PartsParams = {
  readonly parts: ReadonlyArray<SentPart>;
};

const titledSlotOf = ({ key, body }: SectionParams): string => `## ${SLOT_LABELS[key]}\n${body}`;

const sentTextOf = ({ parts }: PartsParams): string => parts.map((part) => part.text).join('\n\n');

const sentPartOf = ({ key, value, room }: PartParams): SentPart => {
  if (value === '') {
    return { key, text: titledSlotOf({ key, body: EMPTY_PLACEHOLDER }), sent: [], leftOut: [] };
  }
  const lines = value.split('\n');
  if (value.length <= room) {
    return { key, text: titledSlotOf({ key, body: value }), sent: lines, leftOut: [] };
  }
  const isNewestLast = key === 'files_touched';
  const newestFirst = isNewestLast ? [...lines].reverse() : lines;
  const lineRoom = room - CUT_MARK.length;
  let used = -1;
  let count = 0;
  for (const line of newestFirst) {
    if (used + 1 + line.length > lineRoom) {
      break;
    }
    used += 1 + line.length;
    count += 1;
  }
  const isFirstTooLong = count === 0;
  const kept = isFirstTooLong
    ? [newestFirst[0]!.slice(0, Math.max(0, lineRoom))]
    : newestFirst.slice(0, count);
  const rest = newestFirst.slice(count);
  const sent = isNewestLast ? kept.reverse() : kept;
  return {
    key,
    text: titledSlotOf({ key, body: `${sent.join('\n')}${CUT_MARK}` }),
    sent,
    leftOut: isNewestLast ? rest.reverse() : rest,
  };
};

export const budgetedSlotsOf = ({
  slots,
}: Params): { readonly text: string; readonly parts: ReadonlyArray<SentPart> } => {
  const valueOf = new Map<SlotKey, string>();
  for (const slot of slots) {
    if (isSlotKey(slot.key)) {
      valueOf.set(slot.key, slot.value.trim());
    }
  }
  const roomOf = new Map<SlotKey, number>(SLOT_KEYS.map((key) => [key, SLOT_BUDGETS[key]]));
  const partsNow = () =>
    SLOT_KEYS.map((key) =>
      sentPartOf({
        key,
        value: valueOf.get(key) ?? '',
        room: roomOf.get(key) ?? SLOT_BUDGETS[key],
      }),
    );
  let parts = partsNow();
  for (const key of SLOT_PRIORITY) {
    const part = parts.find((candidate) => candidate.key === key);
    if (part === undefined || part.leftOut.length === 0) {
      continue;
    }
    const body = part.text.length - titledSlotOf({ key, body: '' }).length;
    const free = PREAMBLE_SLOT_TOTAL_BUDGET - sentTextOf({ parts }).length;
    roomOf.set(key, body + free);
    parts = partsNow();
  }
  return { text: sentTextOf({ parts }), parts };
};
