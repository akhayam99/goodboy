import type { MeetingReport, MeetingReportSectionKind } from '@goodboy/types';
import { REPORT_COPY } from '../../../../../meetings/report/reportCopy';
import { reportActionsOf } from '../../../../../meetings/report/reportActionsOf';
import { reportDecisionsOf } from '../../../../../meetings/report/reportDecisionsOf';
import { reportSectionBodyOf } from '../../../../../meetings/report/reportSectionBodyOf';
import { reportSectionsFromLegacy } from '../../../../../meetings/report/reportSectionsFromLegacy';
import { reportSectionsOfReport } from '../../../../../meetings/report/reportSectionsOfReport';

type Params = {
  readonly report: MeetingReport;
  readonly part: ReportPartName;
};

export type ReportPartName = 'summary' | 'decisions' | 'actions' | 'questions' | 'all';

const KINDS: Readonly<Record<ReportPartName, ReadonlyArray<MeetingReportSectionKind> | null>> = {
  summary: ['summary', 'client_update'],
  decisions: ['decisions'],
  actions: ['actions', 'owners'],
  questions: ['open_questions'],
  all: null,
};

export const reportPartOf = ({ report, part }: Params): string => {
  const sections =
    reportSectionsOfReport({ report }) ??
    reportSectionsFromLegacy({
      summary: report.summary,
      decisions: reportDecisionsOf({ json: report.decisionsJson }),
      actions: reportActionsOf({ json: report.actionsJson }),
    });
  const filled = sections.flatMap((section) => {
    const body = reportSectionBodyOf({ section });
    return body === '' ? [] : [{ kind: section.kind, body }];
  });
  const kinds = KINDS[part];
  const wanted = filled.filter(({ kind }) => kinds === null || kinds.includes(kind));
  if (wanted.length > 0) {
    return wanted
      .map(({ kind, body }) => `${REPORT_COPY.sectionTitles[kind]}\n${body}`)
      .join('\n\n');
  }
  const others = filled.map(({ kind }) => REPORT_COPY.sectionTitles[kind]).join(', ');
  return others === '' ? 'This report is empty.' : `This report has no ${part}. It has: ${others}.`;
};
