import type { MeetingReportSection } from '@goodboy/types';
import { joinFacts } from '../../../shared/utils/joinFacts';

type Params = {
  readonly section: MeetingReportSection;
};

export type ReportSectionRow = Readonly<{
  text: string;
  meta: string | null;
}>;

type MetaParams = {
  readonly facts: ReadonlyArray<string | null>;
};

const rowMetaOf = ({ facts }: MetaParams): string | null => {
  const joined = joinFacts({ facts });
  return joined === '' ? null : joined;
};

export const reportSectionRowsOf = ({ section }: Params): ReadonlyArray<ReportSectionRow> => {
  switch (section.kind) {
    case 'summary':
    case 'client_update':
      return [];
    case 'actions':
      return section.items.map((item) => ({ text: item.text, meta: item.owner }));
    case 'decisions':
      return section.items.map((item) => ({
        text: item.text,
        meta: rowMetaOf({ facts: [item.owner, item.when] }),
      }));
    case 'owners':
      return section.items.map((item) => ({
        text: item.what,
        meta: rowMetaOf({ facts: [item.owner, item.when] }),
      }));
    case 'open_questions':
      return section.items.map((text) => ({ text, meta: null }));
    case 'timeline':
      return section.items.map((item) => ({ text: item.text, meta: item.at }));
    case 'risks':
      return section.items.map((item) => ({ text: item.text, meta: item.level }));
    default: {
      const exhaustive: never = section;
      throw new Error(`unknown report section: ${String(exhaustive)}`);
    }
  }
};
