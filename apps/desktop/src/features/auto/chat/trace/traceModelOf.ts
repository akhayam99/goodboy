import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { autoChildLabelsOf } from '../../autoChildLabelsOf';
import { isAutoDelegationReplaced } from '../../isAutoDelegationReplaced';
import { delegationCardOf } from '../delegationCardOf';
import { numberField } from '../readJson';
import { traceNodeOf } from './traceNodeOf';
import { traceStepOf } from './traceStepOf';
import type { TraceModel, TraceNode, TraceStep } from './traceTypes';

type Params = {
  readonly view: AutoTreeView;
};

type StepParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const stepOfChain = ({ delegation, delegations }: StepParams): TraceStep | null => {
  const own = traceStepOf({ delegation });
  if (own !== null || delegation.retryOf === null) {
    return own;
  }
  const origin = delegations.find((candidate) => candidate.id === delegation.retryOf);
  return origin === undefined ? null : traceStepOf({ delegation: origin });
};

type CompareParams = {
  readonly first: TraceNode;
  readonly second: TraceNode;
};

const compareNodes = ({ first, second }: CompareParams): number =>
  first.step.number - second.step.number ||
  first.step.suffix.localeCompare(second.step.suffix) ||
  first.createdAt - second.createdAt;

export const traceModelOf = ({ view }: Params): TraceModel | null => {
  const labels = autoChildLabelsOf({ delegations: view.delegations });
  const shown = view.delegations.filter(
    (delegation) =>
      !delegation.isAdopted &&
      !isAutoDelegationReplaced({ delegation, delegations: view.delegations }),
  );
  if (shown.length < 2) {
    return null;
  }
  const nodes: TraceNode[] = [];
  for (const delegation of shown) {
    const step = stepOfChain({ delegation, delegations: view.delegations });
    if (step === null) {
      return null;
    }
    const card = delegationCardOf({ delegation, childAgent: null });
    const title = labels.get(card.childAgentId) ?? card.task ?? card.roleLabel;
    nodes.push(traceNodeOf({ delegation, card, step, title }));
  }
  const sorted = nodes.sort((first, second) => compareNodes({ first, second }));
  const revisions = shown.flatMap((delegation) => {
    const revision = numberField({ source: delegation.request, key: 'planRevision' });
    return revision === null ? [] : [revision];
  });
  const isPlan = revisions.length > 0;
  return {
    name: isPlan ? `Plan v${Math.max(...revisions)}` : 'Chain',
    isPlan,
    nodes: sorted,
    stepNumbers: [...new Set(sorted.map((node) => node.step.number))],
  };
};
