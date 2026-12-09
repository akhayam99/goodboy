import { EmptyLine, SectionLabel } from '@goodboy/ui';
import type { MeetingId, MeetingReport } from '@goodboy/types';
import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { ReportActionRow } from './ReportActionRow';
import { reportActionsOf } from './reportActionsOf';
import { REPORT_COPY } from './reportCopy';
import { reportDecisionsOf } from './reportDecisionsOf';
import { reportProviderLabelOf } from './reportProviderLabelOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly report: MeetingReport;
};

export const ReportTab = ({ meetingId, report }: Props) => {
  const decisions = reportDecisionsOf({ json: report.decisionsJson });
  const actions = reportActionsOf({ json: report.actionsJson });
  return (
    <div data-meeting-report="" className="flex min-w-0 flex-col gap-default">
      <section className="flex min-w-0 flex-col gap-tight">
        <p className="whitespace-pre-wrap text-body text-foreground">{report.summary}</p>
        <p className="text-meta text-faint-foreground">
          {`Made by ${reportProviderLabelOf({ provider: report.provider })}, ${formatDayMonth({ at: report.updatedAt })}`}
        </p>
      </section>
      {decisions.length === 0 ? null : (
        <section className="flex min-w-0 flex-col gap-tight">
          <SectionLabel label={REPORT_COPY.decisionsLabel} headingLevel={3} />
          <ul className="flex min-w-0 flex-col gap-tight">
            {decisions.map((decision) => (
              <li key={decision} className="whitespace-pre-wrap text-body text-foreground">
                {decision}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex min-w-0 flex-col gap-tight">
        <SectionLabel label={REPORT_COPY.actionsLabel} headingLevel={3} />
        {actions.length === 0 ? (
          <EmptyLine>{REPORT_COPY.noActionsLine}</EmptyLine>
        ) : (
          <ul className="flex min-w-0 flex-col gap-default">
            {actions.map((action) => (
              <ReportActionRow key={action.text} meetingId={meetingId} action={action} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
