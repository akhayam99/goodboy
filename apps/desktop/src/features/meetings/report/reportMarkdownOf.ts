import type { MeetingReport, MeetingReportSection } from '@goodboy/types';
import { REPORT_COPY } from './reportCopy';
import { reportActionsOf } from './reportActionsOf';
import { reportDecisionsOf } from './reportDecisionsOf';
import { reportSectionRowsOf } from './reportSectionRowsOf';
import { reportSectionsOfReport } from './reportSectionsOfReport';

type SectionParams = {
  readonly section: MeetingReportSection;
};

type ListParams = {
  readonly items: ReadonlyArray<string>;
};

const bulletsOf = ({ items }: ListParams): string => items.map((item) => `- ${item}`).join('\n');

const sectionBodyOf = ({ section }: SectionParams): string => {
  if (section.kind === 'summary') {
    return section.text.trim();
  }
  if (section.kind === 'client_update') {
    return section.blocks
      .map((block) => `**${block.heading}**\n${bulletsOf({ items: block.lines })}`)
      .join('\n\n');
  }
  return bulletsOf({
    items: reportSectionRowsOf({ section }).map((row) =>
      row.meta === null ? row.text : `${row.text} (${row.meta})`,
    ),
  });
};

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
      parts.push(`## ${REPORT_COPY.decisionsLabel}`, bulletsOf({ items: decisions }));
    }
    if (actions.length > 0) {
      parts.push(
        `## ${REPORT_COPY.actionsLabel}`,
        bulletsOf({
          items: actions.map((action) =>
            action.owner === null ? action.text : `${action.text} (${action.owner})`,
          ),
        }),
      );
    }
    return `${parts.join('\n\n')}\n`;
  }
  const parts = sections.flatMap((section) => {
    const body = sectionBodyOf({ section });
    return body === '' ? [] : [`## ${REPORT_COPY.sectionTitles[section.kind]}`, body];
  });
  return `${parts.join('\n\n')}\n`;
};
