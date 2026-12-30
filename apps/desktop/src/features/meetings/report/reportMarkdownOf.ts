import type { MeetingReport } from '@goodboy/types';
import { REPORT_COPY } from './reportCopy';
import { reportActionsOf } from './reportActionsOf';
import { reportBulletsOf } from './reportBulletsOf';
import { reportDecisionsOf } from './reportDecisionsOf';
import { reportSectionBodyOf } from './reportSectionBodyOf';
import { reportSectionsOfReport } from './reportSectionsOfReport';

type Params = {
  readonly report: MeetingReport;
};

export const reportMarkdownOf = ({ report }: Params): string => {
  const sections = reportSectionsOfReport({ report });
  if (sections === null) {
    const decisions = reportDecisionsOf({ json: report.decisionsJson });
    const actions = reportActionsOf({ json: report.actionsJson });
    const parts = [report.summary.trim()];
    if (decisions.length > 0) {
      parts.push(`## ${REPORT_COPY.decisionsLabel}`, reportBulletsOf({ items: decisions }));
    }
    if (actions.length > 0) {
      parts.push(
        `## ${REPORT_COPY.actionsLabel}`,
        reportBulletsOf({
          items: actions.map((action) =>
            action.owner === null ? action.text : `${action.text} (${action.owner})`,
          ),
        }),
      );
    }
    return `${parts.join('\n\n')}\n`;
  }
  const parts = sections.flatMap((section) => {
    const body = reportSectionBodyOf({ section });
    return body === '' ? [] : [`## ${REPORT_COPY.sectionTitles[section.kind]}`, body];
  });
  return `${parts.join('\n\n')}\n`;
};
