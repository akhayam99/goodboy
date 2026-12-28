import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { isStepOwedOf } from '../../../../auto/isStepOwedOf';
import { tracePlanOf } from '../../../../auto/chat/trace/tracePlanOf';
import { traceStepOf } from '../../../../auto/chat/trace/traceStepOf';
import type { StepLine, StepState } from './stepLinesOf';

type Params = {
  readonly view: AutoTreeView;
};

type RootParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const MAX_RETRIES = 20;

const chainRootOf = ({ delegation, delegations }: RootParams): AutoDelegation => {
  let root = delegation;
  for (let hop = 0; hop < MAX_RETRIES; hop += 1) {
    const origin =
      root.retryOf === null
        ? undefined
        : delegations.find((candidate) => candidate.id === root.retryOf);
    if (origin === undefined) {
      break;
    }
    root = origin;
  }
  return root;
};

type AttemptParams = {
  readonly label: string;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const latestAttemptOf = ({ label, delegations }: AttemptParams): AutoDelegation | undefined =>
  delegations
    .filter((delegation) => {
      const step =
        traceStepOf({ delegation }) ??
        traceStepOf({ delegation: chainRootOf({ delegation, delegations }) });
      return step?.label === label;
    })
    .sort((first, second) => second.createdAt - first.createdAt)[0];

type StateParams = {
  readonly attempt: AutoDelegation | undefined;
};

const planStepStateOf = ({ attempt }: StateParams): StepState => {
  if (attempt === undefined) {
    return 'queued';
  }
  if (attempt.state === 'settled') {
    return attempt.outcome === 'completed' && !isStepOwedOf({ delegation: attempt })
      ? 'done'
      : 'attention';
  }
  return attempt.state === 'running' || attempt.state === 'starting' ? 'running' : 'queued';
};

export const planLinesOf = ({ view }: Params): ReadonlyArray<StepLine> | null => {
  const plan = tracePlanOf({ view });
  if (plan === null) {
    return null;
  }
  const steps = plan.steps.map(({ step, title }): StepLine => ({
    key: `plan-${step.label}`,
    ordinal: step.label,
    name: title,
    state: planStepStateOf({
      attempt: latestAttemptOf({ label: step.label, delegations: view.delegations }),
    }),
    reason: null,
  }));
  const dropped = plan.dropped.map((entry): StepLine => ({
    key: `dropped-${entry.id}`,
    ordinal: entry.id,
    name: entry.title,
    state: 'dropped',
    reason: entry.reason === '' ? 'Dropped' : `Dropped: ${entry.reason}`,
  }));
  return [...steps, ...dropped].sort((first, second) =>
    first.ordinal.localeCompare(second.ordinal, 'en', { numeric: true }),
  );
};
