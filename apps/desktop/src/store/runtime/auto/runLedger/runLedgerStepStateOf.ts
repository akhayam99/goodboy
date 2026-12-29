import type { RunLedgerStepState } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { traceStepOf } from '../../../../features/auto/chat/trace/traceStepOf';
import { isAutoDelegationReplaced } from '../../../../features/auto/isAutoDelegationReplaced';
import { isStepOwedOf } from '../../../../features/auto/isStepOwedOf';

type Params = {
  readonly stepId: string;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type ChainParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type FixedParams = {
  readonly delegation: AutoDelegation;
  readonly planned: ReadonlyArray<AutoDelegation>;
};

const isStepOkOf = ({ delegation }: Pick<ChainParams, 'delegation'>): boolean =>
  delegation.outcome === 'completed' && !isStepOwedOf({ delegation });

const plannedRootOf = ({ delegation, delegations }: ChainParams): AutoDelegation | null => {
  if (typeof delegation.request['planRevision'] === 'number') {
    return delegation;
  }
  const origin = delegations.find((candidate) => candidate.id === delegation.retryOf);
  return origin === undefined ? null : plannedRootOf({ delegation: origin, delegations });
};

export const runLedgerStepStateOf = ({ stepId, delegations }: Params): RunLedgerStepState => {
  const planned = delegations.flatMap((delegation) => {
    const root = plannedRootOf({ delegation, delegations });
    const step = root === null ? null : traceStepOf({ delegation: root });
    return step === null || isAutoDelegationReplaced({ delegation, delegations })
      ? []
      : [{ delegation, step }];
  });
  const own = planned.filter(({ step }) => step.label === stepId);
  if (own.length === 0) {
    return 'not started';
  }
  if (own.some(({ delegation }) => delegation.state !== 'settled')) {
    return 'running';
  }
  const open = own.filter(
    ({ delegation, step }) =>
      !isStepOkOf({ delegation }) &&
      !planned.some(
        (other) =>
          isStepOkOf({ delegation: other.delegation }) &&
          other.step.number >= step.number &&
          delegation.settledAt !== null &&
          other.delegation.createdAt >= delegation.settledAt,
      ),
  );
  if (open.length === 0) {
    return 'done';
  }
  return open.every(({ delegation }) => isStepOwedOf({ delegation })) ? 'not finished' : 'blocked';
};
