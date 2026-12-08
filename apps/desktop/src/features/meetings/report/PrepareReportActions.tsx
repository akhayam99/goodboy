import { Button } from '@goodboy/ui';
import { ModelControlChip } from '../../../shared/components/ModelControlChip';
import { ReportHintPopover } from '../../../shared/components/ReportHintPopover';
import { usePendingAction } from '../../../shared/hooks/usePendingAction';
import { actionIntentOf } from '../../actions/actionIntentOf';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { PREPARE_REPORT_COPY } from '../copy/prepareReportCopy';
import { prepareReportDisclosureOf } from '../copy/prepareReportDisclosureOf';
import type { PrepareReportView } from '../hooks/usePrepareReport';

type Props = {
  readonly report: PrepareReportView;
  readonly isFilled?: boolean;
};

type PressParams = {
  readonly key: string;
  readonly task: () => Promise<void>;
};

export const PrepareReportActions = ({ report, isFilled = true }: Props) => {
  const variant = isFilled ? 'primary' : 'secondary';
  const { pendingKeys, run } = usePendingAction();
  const press = ({ key, task }: PressParams) =>
    void run({ key, failureTitle: "Couldn't update the report", task });
  const label = report.hasReport
    ? PREPARE_REPORT_COPY.regenerateLabel
    : PREPARE_REPORT_COPY.createLabel;
  const busyLabel = report.hasReport
    ? PREPARE_REPORT_COPY.regenerateBusyLabel
    : PREPARE_REPORT_COPY.createBusyLabel;
  return (
    <>
      <ModelControlChip
        connectedProviders={report.connectedProviders}
        effective={report.effective}
        suggestion={report.suggestion}
        suggestionLabel={null}
        ariaLabel="Agent"
        isOverridden={report.isPinned}
        isDisabled={report.isBusy}
        onChange={(route) => report.pick({ route })}
      />
      {report.isBusy ? (
        <>
          <Button size="sm" variant={variant} isBusy busyLabel={busyLabel} disabled>
            {label}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            intent={actionIntentOf({ verb: 'Stop' })}
            disabled={pendingKeys.has('stop')}
            onClick={() => press({ key: 'stop', task: report.stop })}
          >
            {PREPARE_REPORT_COPY.stopLabel}
          </Button>
        </>
      ) : (
        <>
          {report.canUndo ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={pendingKeys.has('undo')}
              onClick={() => press({ key: 'undo', task: report.undo })}
            >
              {PREPARE_REPORT_COPY.undoLabel}
            </Button>
          ) : null}
          <ReportHintPopover
            title={report.hasReport ? 'Regenerate report' : 'Create report'}
            confirmLabel={label}
            disclosure={prepareReportDisclosureOf({
              words: report.words,
              providerLabel: PROVIDER_LABEL[report.effective.provider],
            })}
            onConfirm={({ hint }) => {
              void report.prepare({ hint });
            }}
            trigger={({ arm }) => (
              <Button size="sm" variant={variant} disabled={report.words === 0} onClick={arm}>
                {label}
              </Button>
            )}
          />
        </>
      )}
    </>
  );
};
