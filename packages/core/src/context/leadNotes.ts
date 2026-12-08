import type { ContextSlot } from '@goodboy/types';
import { LEAD_NOTES_BUDGETS } from './budgets';
import { LEAD_SUMMARY_HEADINGS } from './slots';
import { leadSectionBodyOf } from './leadSectionBodyOf';
import { parseSummaryDocument } from './summary-document';

const EMPTY_PLACEHOLDER = '·';
const COMPACTING_PLACEHOLDER = '- ...';
const NOTES_TITLE = 'NOTES FROM EARLIER TURNS (rewritten after every turn, the user can edit them)';

type Params = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly isGoalShown?: boolean;
};

type ClipParams = {
  readonly text: string;
  readonly budget: number;
};

const clipToBudget = ({ text, budget }: ClipParams): string => {
  if (text.length <= budget) {
    return text;
  }
  const room = budget - COMPACTING_PLACEHOLDER.length - 1;
  const kept: string[] = [];
  let used = 0;
  for (const line of text.split('\n')) {
    const next = used + line.length + (kept.length > 0 ? 1 : 0);
    if (next > room) {
      break;
    }
    kept.push(line);
    used = next;
  }
  const head = kept.length > 0 ? kept.join('\n') : text.slice(0, Math.max(0, room));
  return `${head}\n${COMPACTING_PLACEHOLDER}`;
};

type SectionParams = {
  readonly title: string;
  readonly text: string;
  readonly budget: number;
};

const titledSectionOf = ({ title, text, budget }: SectionParams): string => {
  const body = text.trim();
  return `## ${title}\n${body === '' ? EMPTY_PLACEHOLDER : clipToBudget({ text: body, budget })}`;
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

export const leadNotesBlockOf = ({ slots, isGoalShown = true }: Params): string => {
  const summary = slotValueOf({ slots, key: 'last_output_summary' });
  const isLead = isLeadSummary({ text: summary });
  const constraints = isLead
    ? leadSectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.constraints })
    : '';
  const failed = isLead
    ? leadSectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.failed })
    : '';
  const earlier =
    isLead || summary.trim() === ''
      ? []
      : [
          titledSectionOf({
            title: 'Earlier summary',
            text: summary,
            budget: LEAD_NOTES_BUDGETS.earlier,
          }),
        ];
  const sections = [
    ...(isGoalShown
      ? [
          titledSectionOf({
            title: 'Goal',
            text: slotValueOf({ slots, key: 'goal' }),
            budget: LEAD_NOTES_BUDGETS.goal,
          }),
        ]
      : []),
    titledSectionOf({
      title: 'Decided',
      text: slotValueOf({ slots, key: 'decisions' }),
      budget: LEAD_NOTES_BUDGETS.decided,
    }),
    titledSectionOf({
      title: 'Constraints you stated',
      text: constraints,
      budget: LEAD_NOTES_BUDGETS.constraints,
    }),
    titledSectionOf({
      title: 'Open questions',
      text: slotValueOf({ slots, key: 'open_questions' }),
      budget: LEAD_NOTES_BUDGETS.questions,
    }),
    titledSectionOf({
      title: 'What failed and why',
      text: failed,
      budget: LEAD_NOTES_BUDGETS.failed,
    }),
  ];
  return [NOTES_TITLE, ...sections, ...earlier].join('\n\n');
};
