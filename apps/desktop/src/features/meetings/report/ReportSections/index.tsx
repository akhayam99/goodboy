import { SectionLabel } from '@goodboy/ui';
import type { MeetingId, MeetingReportSection } from '@goodboy/types';
import { ReportActionRow } from '../ReportActionRow';
import { REPORT_COPY } from '../reportCopy';
import { reportSectionRowsOf } from '../reportSectionRowsOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly sections: ReadonlyArray<MeetingReportSection>;
};

export const ReportSections = ({ meetingId, sections }: Props) => (
  <div data-report-sections="" className="flex min-w-0 flex-col gap-section">
    {sections.map((section, index) => (
      <section
        key={`${section.kind}-${index}`}
        data-report-section={section.kind}
        className="flex min-w-0 flex-col gap-tight"
      >
        <SectionLabel label={REPORT_COPY.sectionTitles[section.kind]} headingLevel={3} />
        {section.kind === 'summary' ? (
          <p className="whitespace-pre-wrap text-prose text-foreground">{section.text}</p>
        ) : null}
        {section.kind === 'client_update'
          ? section.blocks.map((block) => (
              <div key={block.heading} className="flex min-w-0 flex-col gap-tight">
                <p className="text-ui text-strong text-foreground">{block.heading}</p>
                <ul className="flex min-w-0 flex-col gap-tight">
                  {block.lines.map((line) => (
                    <li key={line} className="whitespace-pre-wrap text-body text-foreground">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          : null}
        {section.kind === 'actions' && section.items.length > 0 ? (
          <ul className="flex min-w-0 flex-col gap-default">
            {section.items.map((item) => (
              <ReportActionRow key={item.text} meetingId={meetingId} action={item} />
            ))}
          </ul>
        ) : null}
        {section.kind !== 'actions' &&
        section.kind !== 'summary' &&
        section.kind !== 'client_update' ? (
          <ul className="flex min-w-0 flex-col gap-tight">
            {reportSectionRowsOf({ section }).map((row) => (
              <li key={row.text} className="flex min-w-0 flex-col">
                <span className="whitespace-pre-wrap text-body text-foreground">{row.text}</span>
                {row.meta === null ? null : (
                  <span className="text-meta text-muted-foreground">{row.meta}</span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    ))}
  </div>
);
