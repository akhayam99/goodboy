import {
  LEAD_SUMMARY_HEADINGS,
  leadSectionBodyOf,
  leadSummaryOf,
  type SlotKey,
} from '@goodboy/core/context';
import type { Agent, ContextSlot } from '@goodboy/types';

export type LeadNoteHeading =
  'Goal' | 'Decided' | 'Constraints you stated' | 'Open questions' | 'What failed and why';

export type LeadNoteRow = Readonly<{
  heading: LeadNoteHeading;
  text: string;
}>;

type SlotsParams = {
  readonly slots: ReadonlyArray<ContextSlot>;
};

type ValueParams = SlotsParams & {
  readonly key: SlotKey;
};

const slotValueOf = ({ slots, key }: ValueParams): string =>
  slots.find((slot) => slot.key === key)?.value ?? '';

export const leadNoteRowsOf = ({ slots }: SlotsParams): ReadonlyArray<LeadNoteRow> => {
  const summary = slotValueOf({ slots, key: 'last_output_summary' });
  return [
    { heading: 'Goal', text: slotValueOf({ slots, key: 'goal' }) },
    { heading: 'Decided', text: slotValueOf({ slots, key: 'decisions' }) },
    {
      heading: 'Constraints you stated',
      text: leadSectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.constraints }),
    },
    { heading: 'Open questions', text: slotValueOf({ slots, key: 'open_questions' }) },
    {
      heading: 'What failed and why',
      text: leadSectionBodyOf({ text: summary, heading: LEAD_SUMMARY_HEADINGS.failed }),
    },
  ];
};

type TextOfParams = {
  readonly name: LeadNoteHeading;
};

type WriteParams = SlotsParams & {
  readonly heading: LeadNoteHeading;
  readonly text: string;
};

export type LeadNoteWrite = Readonly<{
  key: SlotKey;
  value: string;
  lockedHeading: string | null;
}>;

export const leadNoteWriteOf = ({ slots, heading, text }: WriteParams): LeadNoteWrite => {
  const rows = leadNoteRowsOf({ slots });
  const textOf = ({ name }: TextOfParams): string =>
    rows.find((row) => row.heading === name)?.text ?? '';
  switch (heading) {
    case 'Goal':
      return { key: 'goal', value: text, lockedHeading: null };
    case 'Decided':
      return { key: 'decisions', value: text, lockedHeading: null };
    case 'Open questions':
      return { key: 'open_questions', value: text, lockedHeading: null };
    case 'Constraints you stated':
      return {
        key: 'last_output_summary',
        value: leadSummaryOf({
          constraints: text,
          failed: textOf({ name: 'What failed and why' }),
        }),
        lockedHeading: LEAD_SUMMARY_HEADINGS.constraints,
      };
    case 'What failed and why':
      return {
        key: 'last_output_summary',
        value: leadSummaryOf({
          constraints: textOf({ name: 'Constraints you stated' }),
          failed: text,
        }),
        lockedHeading: LEAD_SUMMARY_HEADINGS.failed,
      };
    default: {
      const exhaustive: never = heading;
      throw new Error(`unknown note heading: ${String(exhaustive)}`);
    }
  }
};

type AgentsParams = {
  readonly agents: ReadonlyArray<Agent>;
};

export const leadAgentsLineOf = ({ agents }: AgentsParams): string => {
  const children = agents.filter(
    (agent) =>
      agent.kind !== 'auto' && agent.parentAgentId !== undefined && agent.deletedAt === undefined,
  );
  if (children.length === 0) {
    return 'No agent has run yet.';
  }
  const kinds = [...new Set(children.map((agent) => agent.kind))];
  const parts = kinds.map(
    (kind) => `${children.filter((agent) => agent.kind === kind).length} ${kind}`,
  );
  return `${children.length} ${children.length === 1 ? 'agent' : 'agents'}: ${parts.join(', ')}`;
};
