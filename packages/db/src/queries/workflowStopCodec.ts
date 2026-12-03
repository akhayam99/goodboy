import type { WorkflowOrchestrationStop, WorkflowOrchestrationStopKind } from '@goodboy/types';
import { RETIRED_RUN_MESSAGE, RETIRED_RUN_STOP_KIND } from './retire-open-workflow-runs';

const OPERATOR_STOP_OF_AUTO_RUN = 'operator:auto-run';

export const READ_ONLY_STOP_KINDS_SQL = `('closed', '${RETIRED_RUN_STOP_KIND}')`;

type StoredStopParams = {
  readonly stop: WorkflowOrchestrationStop;
};

export const withAutoRunFlag = ({ stop }: StoredStopParams): WorkflowOrchestrationStop =>
  String(stop.kind) === OPERATOR_STOP_OF_AUTO_RUN
    ? { ...stop, kind: 'operator', wasAutoRun: true }
    : stop;

type StopKindParams = {
  readonly stop: WorkflowOrchestrationStop | null;
};

export const stopKindColumnOf = ({ stop }: StopKindParams): string => {
  if (stop === null) {
    return 'failure';
  }
  return stop.kind === 'operator' && stop.wasAutoRun === true
    ? OPERATOR_STOP_OF_AUTO_RUN
    : stop.kind;
};

type StoredColumnsParams = {
  readonly message: string | null;
  readonly kind: WorkflowOrchestrationStopKind;
};

export const storedStopOf = ({
  message,
  kind,
}: StoredColumnsParams): WorkflowOrchestrationStop | null => {
  if (kind === RETIRED_RUN_STOP_KIND) {
    return { kind, message: RETIRED_RUN_MESSAGE };
  }
  return message == null || message === '' ? null : withAutoRunFlag({ stop: { kind, message } });
};
