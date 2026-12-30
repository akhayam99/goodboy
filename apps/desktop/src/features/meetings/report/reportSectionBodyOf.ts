import type { MeetingReportSection } from '@goodboy/types';
import { reportBulletsOf } from './reportBulletsOf';
import { reportSectionRowsOf } from './reportSectionRowsOf';

type Params = {
  readonly section: MeetingReportSection;
};

export const reportSectionBodyOf = ({ section }: Params): string => {
  if (section.kind === 'summary') {
    return section.text.trim();
  }
  if (section.kind === 'client_update') {
    return section.blocks
      .map((block) => `**${block.heading}**\n${reportBulletsOf({ items: block.lines })}`)
      .join('\n\n');
  }
  return reportBulletsOf({
    items: reportSectionRowsOf({ section }).map((row) =>
      row.meta === null ? row.text : `${row.text} (${row.meta})`,
    ),
  });
};
