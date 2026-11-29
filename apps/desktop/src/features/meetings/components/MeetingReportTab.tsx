import { EmptyLine } from '@goodboy/ui';
import type { MeetingReport } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';

type Props = {
  readonly report: MeetingReport | null;
};

export const MeetingReportTab = ({ report }: Props) => {
  if (report === null) {
    return <EmptyLine>No report yet.</EmptyLine>;
  }
  return (
    <div data-meeting-report="" className="flex min-w-0 flex-col gap-2">
      <p className="whitespace-pre-wrap text-body text-foreground">{report.summary}</p>
      <p className="text-meta text-faint-foreground">
        {`Prepared ${formatDateTime({ at: report.createdAt })} by ${report.provider} from ${countNoun({ count: report.wordsSent, one: 'word' })}.`}
      </p>
    </div>
  );
};
