import type { ContextSlot } from '@goodboy/types';
import { LEAD_NOTES_BUDGETS } from './budgets';
import { LEAD_SUMMARY_HEADINGS } from './slots';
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

const clippedOf = ({ text, budget }: ClipParams): string => {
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

const sectionOf = ({ title, text, budget }: SectionParams): string => {
  const body = text.trim();
  return `## ${title}\n${body === '' ? EMPTY_PLACEHOLDER : clippedOf({ text: body, budget })}`;
};

type SlotParams = {
  readonly slots: ReadonlyArray<ContextSlot>;
  readonly key: string;
};

const valueOf = ({ slots, key }: SlotParams): string => {
  const slot = slots.find((candidate) => candidate.key === key);
  return slot === undefined || slot.enabled === false ? '' : slot.value;
};

type HeadingParams = {
  readonly text: string;
  readonly heading: string;
};

const sectionBodyOf = ({ text, heading }: HeadingParams): string => {
  const wanted = heading.toLowerCase();
  const block = parseSummaryDocument({ text }).blocks.find(
    (candidate) => candidate.title.trim().toLowerCase() === wanted,
  );
  return block?.body?.trim() ?? '';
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
  const summary = valueOf({ slots, key: 'last_output_summary' });
  const isLead = isLeadSummary({ text: summary });
  const constraints = isLead
    ? sectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.constraints })
    : '';
  const failed = isLead
    ? sectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.failed })
    : '';
  const earlier =
    isLead || summary.trim() === ''
      ? []
      : [
          sectionOf({
            title: 'Earlier summary',
            text: summary,
            budget: LEAD_NOTES_BUDGETS.failed,
          }),
        ];
  const sections = [
    ...(isGoalShown
      ? [
          sectionOf({
            title: 'Goal',
            text: valueOf({ slots, key: 'goal' }),
            budget: LEAD_NOTES_BUDGETS.goal,
          }),
        ]
      : []),
    sectionOf({
      title: 'Decided',
      text: valueOf({ slots, key: 'decisions' }),
      budget: LEAD_NOTES_BUDGETS.decided,
    }),
    sectionOf({
      title: 'Constraints you stated',
      text: constraints,
      budget: LEAD_NOTES_BUDGETS.constraints,
    }),
    sectionOf({
      title: 'Open questions',
      text: valueOf({ slots, key: 'open_questions' }),
      budget: LEAD_NOTES_BUDGETS.questions,
    }),
    sectionOf({
      title: 'What failed and why',
      text: failed,
      budget: LEAD_NOTES_BUDGETS.failed,
    }),
  ];
  return [NOTES_TITLE, ...sections, ...earlier].join('\n\n');
};
