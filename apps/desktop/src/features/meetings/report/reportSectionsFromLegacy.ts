import type { MeetingReportSection } from '@goodboy/types';
import type { ReportAction } from './reportTypes';

type Params = {
  readonly summary: string;
  readonly decisions: ReadonlyArray<string>;
  readonly actions: ReadonlyArray<ReportAction>;
};

export const reportSectionsFromLegacy = ({
  summary,
  decisions,
  actions,
}: Params): ReadonlyArray<MeetingReportSection> => [
  { kind: 'summary', text: summary },
  {
    kind: 'decisions',
    items: decisions.map((text) => ({ text, owner: null, when: null })),
  },
  { kind: 'actions', items: actions.map((action) => ({ text: action.text, owner: action.owner })) },
];
