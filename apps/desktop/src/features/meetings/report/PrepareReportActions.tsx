import { Button } from '@goodboy/ui';
import { ModelControlChip } from '../../../shared/components/ModelControlChip';
import { PREPARE_REPORT_COPY } from '../copy/prepareReportCopy';
import type { PrepareReportView } from '../hooks/usePrepareReport';

type Props = {
  readonly report: PrepareReportView;
  readonly isStepDown?: boolean;
};

export const PrepareReportActions = ({ report, isStepDown = false }: Props) => (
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
    <Button
      size="sm"
      variant={isStepDown ? 'secondary' : 'primary'}
      isBusy={report.isBusy}
      busyLabel={PREPARE_REPORT_COPY.busyLabel}
      disabled={report.words === 0}
      onClick={() => void report.prepare()}
    >
      {PREPARE_REPORT_COPY.label}
    </Button>
  </>
);
