import type { WorkflowOrchestrationStop, WorkflowOrchestrationStopKind } from '@goodboy/types';

const OPERATOR_STOP_OF_AUTO_RUN = 'operator:auto-run';

export const READ_ONLY_STOP_KINDS_SQL = "('closed')";

const STOP_KINDS = [
  'failure',
  'budget',
  'questions',
  'operator',
  'closed',
  'needs-approval',
  'plan-approval',
  'paused',
  'preset-change',
] as const satisfies ReadonlyArray<WorkflowOrchestrationStopKind>;

const STOP_KIND_BY_NAME: ReadonlyMap<string, WorkflowOrchestrationStopKind> = new Map(
  STOP_KINDS.map((kind) => [kind, kind]),
);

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
  readonly kind: string;
};

export const storedStopOf = ({
  message,
  kind,
}: StoredColumnsParams): WorkflowOrchestrationStop | null => {
  const knownKind = STOP_KIND_BY_NAME.get(kind);
  if (knownKind === undefined) {
    return { kind: 'closed', message: message ?? '' };
  }
  return message == null || message === ''
    ? null
    : withAutoRunFlag({ stop: { kind: knownKind, message } });
};
