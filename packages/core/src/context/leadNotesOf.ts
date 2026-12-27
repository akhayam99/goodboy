import type { ContextSlot } from '@goodboy/types';
import { LEAD_NOTES_BUDGETS, PREAMBLE_SLOT_TOTAL_BUDGET } from './budgets';
import { shareRoomOf, type RoomPart, type SharedRoom } from './shareRoomOf';
import { LEAD_SUMMARY_HEADINGS } from './slots';
import { leadSectionBodyOf } from './leadSectionBodyOf';
import { parseSummaryDocument } from './summary-document';

const NOTES_TITLE = 'NOTES FROM EARLIER TURNS (rewritten after every turn, the user can edit them)';
const NOTES_HEAD = `${NOTES_TITLE}\n\n`;

export type LeadNoteKey = keyof typeof LEAD_NOTES_BUDGETS;

const NOTE_PRIORITY = [
  'goal',
  'decided',
  'constraints',
  'failed',
  'earlier',
  'questions',
] satisfies ReadonlyArray<LeadNoteKey>;

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly isGoalShown?: boolean;
};

type SlotParams = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly key: string;
};

const slotValueOf = ({ slots, key }: SlotParams): string => {
  const slot = slots.find((candidate) => candidate.key === key);
  return slot === undefined || slot.enabled === false ? '' : slot.value;
};

type TextParams = {
  readonly text: string;
};

const isLeadSummary = ({ text }: TextParams): boolean =>
  parseSummaryDocument({ text }).blocks.some((block) =>
    Object.values(LEAD_SUMMARY_HEADINGS).some(
      (heading) => block.title.trim().toLowerCase() === heading.toLowerCase(),
    ),
  );

export const leadNotesOf = ({ slots, isGoalShown = true }: Params): SharedRoom<LeadNoteKey> => {
  const summary = slotValueOf({ slots, key: 'last_output_summary' });
  const isLead = isLeadSummary({ text: summary });
  const notes: ReadonlyArray<Omit<RoomPart<LeadNoteKey>, 'share'>> = [
    ...(isGoalShown
      ? ([{ key: 'goal', title: 'Goal', value: slotValueOf({ slots, key: 'goal' }) }] as const)
      : []),
    { key: 'decided', title: 'Decided', value: slotValueOf({ slots, key: 'decisions' }) },
    {
      key: 'constraints',
      title: 'Constraints you stated',
      value: isLead
        ? leadSectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.constraints })
        : '',
    },
    {
      key: 'questions',
      title: 'Open questions',
      value: slotValueOf({ slots, key: 'open_questions' }),
    },
    {
      key: 'failed',
      title: 'What failed and why',
      value: isLead
        ? leadSectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.failed })
        : '',
    },
    ...(isLead || summary.trim() === ''
      ? []
      : ([{ key: 'earlier', title: 'Earlier summary', value: summary }] as const)),
  ];
  const room = shareRoomOf({
    parts: notes.map((note) => ({ ...note, share: LEAD_NOTES_BUDGETS[note.key] })),
    order: NOTE_PRIORITY,
    total: PREAMBLE_SLOT_TOTAL_BUDGET - NOTES_HEAD.length,
  });
  return { text: `${NOTES_HEAD}${room.text}`, parts: room.parts };
};
