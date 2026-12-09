import type { MeetingReportSection } from '@goodboy/types';
import type { ReportAction } from './reportTypes';

type Params = {
  readonly sections: ReadonlyArray<MeetingReportSection>;
};

export type ReportLegacy = Readonly<{
  summary: string;
  decisions: ReadonlyArray<string>;
  actions: ReadonlyArray<ReportAction>;
}>;

export const reportLegacyOf = ({ sections }: Params): ReportLegacy => {
  const summaries: Array<string> = [];
  const decisions: Array<string> = [];
  const actions: Array<ReportAction> = [];
  for (const section of sections) {
    if (section.kind === 'summary') {
      summaries.push(section.text);
    }
    if (section.kind === 'decisions') {
      decisions.push(...section.items.map((item) => item.text));
    }
    if (section.kind === 'actions') {
      actions.push(...section.items.map((item) => ({ text: item.text, owner: item.owner })));
    }
  }
  return { summary: summaries.join('\n\n'), decisions, actions };
};
