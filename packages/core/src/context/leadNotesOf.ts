import type { ContextSlot } from '@goodboy/types';
import { LEAD_NOTES_BUDGETS, PREAMBLE_SLOT_TOTAL_BUDGET } from './budgets';
import { shareRoomOf, type RoomPart, type SharedRoom } from './shareRoomOf';
import { LEAD_SUMMARY_HEADINGS } from './slots';
import { leadSectionBodyOf } from './leadSectionBodyOf';
import { UNKNOWN_VOICES, type NoteVoices } from './noteVoices';
import { parseSummaryDocument } from './summary-document';
import { voicedTextOf } from './voicedTextOf';

const NOTES_TITLE = 'NOTES FROM EARLIER TURNS (rewritten after every turn, the user can edit them)';
const NOTES_HEAD = `${NOTES_TITLE}\n\n`;

export type LeadNoteKey = keyof typeof LEAD_NOTES_BUDGETS;

const NOTE_PRIORITY = [
  'goal',
  'ruled',
  'decided',
  'constraints',
  'failed',
  'earlier',
  'questions',
] satisfies ReadonlyArray<LeadNoteKey>;

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly isGoalShown?: boolean;
  readonly voices?: NoteVoices;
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

type OwnParams = {
  readonly voices: NoteVoices;
};

type HeadingParams = {
  readonly heading: string;
};

const ownNoteKeysOf = ({ voices }: OwnParams): ReadonlyArray<LeadNoteKey> => {
  const isOwnHeading = ({ heading }: HeadingParams): boolean =>
    voices.ownHeadings.some((own) => own.trim().toLowerCase() === heading.toLowerCase());
  return [
    'ruled',
    ...(voices.ownKeys.includes('goal') ? (['goal'] as const) : []),
    ...(voices.ownKeys.includes('open_questions') ? (['questions'] as const) : []),
    ...(isOwnHeading({ heading: LEAD_SUMMARY_HEADINGS.constraints })
      ? (['constraints'] as const)
      : []),
    ...(isOwnHeading({ heading: LEAD_SUMMARY_HEADINGS.failed }) ? (['failed'] as const) : []),
  ];
};

export const leadNotesOf = ({
  slots,
  isGoalShown = true,
  voices = UNKNOWN_VOICES,
}: Params): SharedRoom<LeadNoteKey> => {
  const decisions = slotValueOf({ slots, key: 'decisions' });
  const ruled = decisions.trim() === '' ? '' : (voices.decided?.own ?? '');
  const decided = decisions.trim() === '' ? '' : (voices.decided?.noted ?? decisions);
  const summary = slotValueOf({ slots, key: 'last_output_summary' });
  const isLead = isLeadSummary({ text: summary });
  const notes: ReadonlyArray<Omit<RoomPart<LeadNoteKey>, 'share'>> = [
    ...(isGoalShown
      ? ([{ key: 'goal', title: 'Goal', value: slotValueOf({ slots, key: 'goal' }) }] as const)
      : []),
    ...(ruled === ''
      ? []
      : ([{ key: 'ruled', title: 'Decided by the user', value: ruled }] as const)),
    { key: 'decided', title: 'Decided', value: decided },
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
  const text = voicedTextOf({ parts: room.parts, ownKeys: ownNoteKeysOf({ voices }) });
  return { text: `${NOTES_HEAD}${text}`, parts: room.parts };
};
