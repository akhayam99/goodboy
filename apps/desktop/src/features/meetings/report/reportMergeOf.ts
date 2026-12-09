import type { MeetingReportSection } from '@goodboy/types';
import { offsetLabelOf } from '../transcriptOf';
import { reportLegacyOf } from './reportLegacyOf';
import type { ReportOutput } from './reportTypes';

export type ReportPart = Readonly<{
  startMs: number;
  output: ReportOutput;
}>;

type Params = {
  readonly parts: ReadonlyArray<ReportPart>;
};

type KeyParams = {
  readonly text: string;
};

const mergeKeyOf = ({ text }: KeyParams): string => text.toLowerCase();

type PairParams = {
  readonly into: MeetingReportSection;
  readonly more: MeetingReportSection;
};

const withMore = ({ into, more }: PairParams): MeetingReportSection => {
  if (into.kind === 'decisions' && more.kind === 'decisions') {
    const seen = new Set(into.items.map((item) => mergeKeyOf({ text: item.text })));
    return {
      kind: 'decisions',
      items: [
        ...into.items,
        ...more.items.filter((item) => !seen.has(mergeKeyOf({ text: item.text }))),
      ],
    };
  }
  if (into.kind === 'actions' && more.kind === 'actions') {
    const seen = new Set(into.items.map((item) => mergeKeyOf({ text: item.text })));
    return {
      kind: 'actions',
      items: [
        ...into.items,
        ...more.items.filter((item) => !seen.has(mergeKeyOf({ text: item.text }))),
      ],
    };
  }
  if (into.kind === 'owners' && more.kind === 'owners') {
    return { kind: 'owners', items: [...into.items, ...more.items] };
  }
  if (into.kind === 'open_questions' && more.kind === 'open_questions') {
    const seen = new Set(into.items.map((item) => mergeKeyOf({ text: item })));
    return {
      kind: 'open_questions',
      items: [...into.items, ...more.items.filter((item) => !seen.has(mergeKeyOf({ text: item })))],
    };
  }
  if (into.kind === 'client_update' && more.kind === 'client_update') {
    return { kind: 'client_update', blocks: [...into.blocks, ...more.blocks] };
  }
  if (into.kind === 'timeline' && more.kind === 'timeline') {
    return { kind: 'timeline', items: [...into.items, ...more.items] };
  }
  if (into.kind === 'risks' && more.kind === 'risks') {
    const seen = new Set(into.items.map((item) => mergeKeyOf({ text: item.text })));
    return {
      kind: 'risks',
      items: [
        ...into.items,
        ...more.items.filter((item) => !seen.has(mergeKeyOf({ text: item.text }))),
      ],
    };
  }
  return into;
};

type SummaryParams = {
  readonly part: ReportPart;
};

const summaryTextOf = ({ part }: SummaryParams): string | null => {
  const texts = part.output.sections.flatMap((section) =>
    section.kind === 'summary' ? [section.text] : [],
  );
  return texts.length === 0
    ? null
    : `From ${offsetLabelOf({ ms: part.startMs })}: ${texts.join(' ')}`;
};

export const reportMergeOf = ({ parts }: Params): ReportOutput => {
  const [only] = parts;
  if (parts.length === 1 && only !== undefined) {
    return only.output;
  }
  const summaries = parts.flatMap((part) => {
    const text = summaryTextOf({ part });
    return text === null ? [] : [text];
  });
  const merged: Array<MeetingReportSection> = [];
  for (const part of parts) {
    for (const section of part.output.sections) {
      if (section.kind === 'summary') {
        continue;
      }
      const index = merged.findIndex((entry) => entry.kind === section.kind);
      const current = merged[index];
      if (current === undefined) {
        merged.push(section);
        continue;
      }
      merged[index] = withMore({ into: current, more: section });
    }
  }
  const sections: ReadonlyArray<MeetingReportSection> =
    summaries.length > 0 ? [{ kind: 'summary', text: summaries.join('\n\n') }, ...merged] : merged;
  return { ...reportLegacyOf({ sections }), sections };
};
