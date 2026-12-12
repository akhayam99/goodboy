import { Button, CopyButton } from '@goodboy/ui';
import type { MeetingReport } from '@goodboy/types';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { formatDayMonth } from '../../../../shared/utils/time/formatDayMonth';
import type { PrepareReportView } from '../../hooks/usePrepareReport';
import { REPORT_COPY } from '../reportCopy';
import { reportMarkdownOf } from '../reportMarkdownOf';
import { reportProviderLabelOf } from '../reportProviderLabelOf';

type Props = {
  readonly report: MeetingReport;
  readonly prepare: PrepareReportView;
  readonly isAsking: boolean;
  readonly onWriteAgain: () => void;
};

export const ReportMeta = ({ report, prepare, isAsking, onWriteAgain }: Props) => {
  const { pendingKeys, run } = usePendingAction();
  const made = `Made by ${reportProviderLabelOf({ provider: report.provider })}, ${formatDayMonth({ at: report.updatedAt })}`;
  return (
    <div
      data-report-meta=""
      className="flex min-w-0 flex-wrap items-center justify-between gap-tight"
    >
      <p className="min-w-0 flex-1 truncate text-meta text-muted-foreground">
        {report.ask === '' ? made : `${made} · ${REPORT_COPY.askedLabel}: ${report.ask}`}
      </p>
      <div className="flex shrink-0 items-center gap-1">
        <CopyButton
          value={reportMarkdownOf({ report })}
          label={REPORT_COPY.copyReportLabel}
          presentation="icon"
        />
        {prepare.canUndo ? (
          <Button
            size="xs"
            variant="quiet"
            disabled={pendingKeys.has('undo')}
            onClick={() =>
              void run({
                key: 'undo',
                failureTitle: REPORT_COPY.undoFailedLabel,
                task: prepare.undo,
              })
            }
          >
            {REPORT_COPY.undoLabel}
          </Button>
        ) : null}
        {isAsking ? null : (
          <Button size="xs" variant="quiet" onClick={onWriteAgain}>
            {REPORT_COPY.writeAgainLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
