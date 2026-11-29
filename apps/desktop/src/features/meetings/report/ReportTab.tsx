import { EmptyLine, SectionLabel } from '@goodboy/ui';
import type {
  MeetingId,
  MeetingReport,
  MeetingSpeaker,
  MeetingTranscriptLine,
} from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { PrepareReportBlock } from './PrepareReportBlock';
import { ReportActionRow } from './ReportActionRow';
import { reportActionsOf } from './reportActionsOf';
import { REPORT_COPY } from './reportCopy';
import { reportDecisionsOf } from './reportDecisionsOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly report: MeetingReport | null;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const ReportTab = ({ meetingId, report, lines, speakers }: Props) => {
  const decisions = report === null ? [] : reportDecisionsOf({ json: report.decisionsJson });
  const actions = report === null ? [] : reportActionsOf({ json: report.actionsJson });
  return (
    <div data-meeting-report="" className="flex min-w-0 flex-col gap-4">
      {lines.length > 0 ? (
        <PrepareReportBlock meetingId={meetingId} lines={lines} speakers={speakers} />
      ) : null}
      {report === null ? <EmptyLine>{REPORT_COPY.noReportLine}</EmptyLine> : null}
      {report === null ? null : (
        <>
          <section className="flex min-w-0 flex-col gap-1">
            <p className="whitespace-pre-wrap text-body text-foreground">{report.summary}</p>
            <p className="text-meta text-faint-foreground">
              {`Prepared ${formatDateTime({ at: report.updatedAt })} by Claude from ${countNoun({ count: report.wordsSent, one: 'word' })}.`}
            </p>
          </section>
          {decisions.length === 0 ? null : (
            <section className="flex min-w-0 flex-col gap-1">
              <SectionLabel label={REPORT_COPY.decisionsLabel} headingLevel={3} />
              <ul className="flex min-w-0 flex-col gap-1">
                {decisions.map((decision) => (
                  <li key={decision} className="whitespace-pre-wrap text-body text-foreground">
                    {decision}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="flex min-w-0 flex-col gap-1">
            <SectionLabel label={REPORT_COPY.actionsLabel} headingLevel={3} />
            {actions.length === 0 ? (
              <EmptyLine>{REPORT_COPY.noActionsLine}</EmptyLine>
            ) : (
              <ul className="flex min-w-0 flex-col gap-3">
                {actions.map((action) => (
                  <ReportActionRow key={action.text} meetingId={meetingId} action={action} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
};
