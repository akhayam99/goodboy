import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { autoChildLabelsOf } from '../../autoChildLabelsOf';
import { isAutoDelegationReplaced } from '../../isAutoDelegationReplaced';
import { isAutoLeadActiveOf } from '../../isAutoLeadActiveOf';
import { delegationCardOf } from '../delegationCardOf';
import { userMessageTimesOf } from '../userMessageTimesOf';
import { traceNodeOf } from './traceNodeOf';
import { tracePlanOf, type TracePlan } from './tracePlanOf';
import { tracePlannedNodeOf } from './tracePlannedNodeOf';
import { traceStepOf } from './traceStepOf';
import type { TraceModel, TraceNode, TraceSegment, TraceStep } from './traceTypes';

type Params = {
  readonly view: AutoTreeView;
};

type StepParams = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type NodesParams = {
  readonly view: AutoTreeView;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type CompareParams = {
  readonly first: TraceNode;
  readonly second: TraceNode;
};

type ModelParams = {
  readonly name: string;
  readonly isPlan: boolean;
  readonly nodes: ReadonlyArray<TraceNode>;
};

type SegmentParams = {
  readonly key: string;
  readonly model: TraceModel;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const stepOfChain = ({ delegation, delegations }: StepParams): TraceStep | null => {
  return (
    traceStepOf({ delegation }) ??
    traceStepOf({ delegation: chainRootOf({ delegation, delegations }) })
  );
};

const isOfPlan = ({ delegation, delegations }: StepParams): boolean => {
  if (typeof delegation.request['planRevision'] === 'number') {
    return true;
  }
  const origin =
    delegation.retryOf === null
      ? undefined
      : delegations.find((candidate) => candidate.id === delegation.retryOf);
  return origin !== undefined && isOfPlan({ delegation: origin, delegations });
};

const chainRootOf = ({ delegation, delegations }: StepParams): AutoDelegation => {
  const origin =
    delegation.retryOf === null
      ? undefined
      : delegations.find((candidate) => candidate.id === delegation.retryOf);
  return origin === undefined ? delegation : chainRootOf({ delegation: origin, delegations });
};

const compareNodes = ({ first, second }: CompareParams): number => {
  const byNumber = first.step.number - second.step.number;
  if (byNumber !== 0) {
    return byNumber;
  }
  const bySuffix = first.step.suffix.localeCompare(second.step.suffix);
  if (bySuffix !== 0) {
    return bySuffix;
  }
  return first.createdAt - second.createdAt;
};

const nodesOf = ({ view, delegations }: NodesParams): ReadonlyArray<TraceNode> => {
  const labels = autoChildLabelsOf({ delegations: view.delegations });
  const sorted = [...delegations].sort((first, second) => first.createdAt - second.createdAt);
  const isLeadActive = isAutoLeadActiveOf({ phase: view.tree.phase });
  const nodes: TraceNode[] = [];
  let last = 0;
  for (const delegation of sorted) {
    const step = stepOfChain({ delegation, delegations: view.delegations });
    const card = delegationCardOf({
      delegation,
      childAgent: null,
      isReplaced: isAutoDelegationReplaced({ delegation, delegations: view.delegations }),
      isLeadActive,
    });
    const title = labels.get(card.childAgentId) ?? card.task ?? card.roleLabel;
    last = step?.number ?? last;
    nodes.push(traceNodeOf({ delegation, card, step, title, fallbackNumber: last }));
  }
  return nodes;
};

const orderedOf = ({ nodes }: Pick<ModelParams, 'nodes'>): ReadonlyArray<TraceNode> => {
  const numbered = nodes
    .filter((node) => node.isNumbered)
    .sort((first, second) => compareNodes({ first, second }));
  const result: TraceNode[] = [...numbered];
  const loose = nodes
    .filter((node) => !node.isNumbered)
    .sort((first, second) => first.createdAt - second.createdAt);
  for (const node of loose) {
    const before = result.reduce(
      (found, other, index) => (other.createdAt <= node.createdAt ? index : found),
      -1,
    );
    result.splice(before + 1, 0, node);
  }
  return result;
};

const traceModelFrom = ({ name, isPlan, nodes }: ModelParams): TraceModel => {
  const ordered = orderedOf({ nodes });
  return {
    name,
    isPlan,
    nodes: ordered,
    stepNumbers: [...new Set(ordered.filter((node) => node.isNumbered).map((n) => n.step.number))],
  };
};

const segmentOf = ({ key, model, delegations }: SegmentParams): TraceSegment => ({
  key,
  model,
  delegationIds: new Set(delegations.map((delegation) => delegation.id)),
});

type LooseParams = {
  readonly loose: AutoDelegation;
  readonly planned: ReadonlyArray<AutoDelegation>;
  readonly plan: TracePlan;
  readonly hasWaiting: boolean;
  readonly cuts: ReadonlyArray<number>;
};

type ChainsParams = {
  readonly view: AutoTreeView;
  readonly chain: ReadonlyArray<AutoDelegation>;
};

type PlanParams = {
  readonly view: AutoTreeView;
  readonly plan: TracePlan;
  readonly shown: ReadonlyArray<AutoDelegation>;
};

const isLooseOfOpenPlan = ({ loose, planned, plan, hasWaiting, cuts }: LooseParams): boolean => {
  if (loose.createdAt < plan.createdAt) {
    return false;
  }
  if (planned.length === 0) {
    return true;
  }
  if (
    planned.some(
      (delegation) => delegation.settledAt === null || delegation.settledAt >= loose.createdAt,
    )
  ) {
    return true;
  }
  const restedAt = Math.max(...planned.map((delegation) => delegation.settledAt ?? 0));
  return hasWaiting && !cuts.some((cut) => cut > restedAt && cut <= loose.createdAt);
};

const planSegmentOf = ({ view, plan, shown }: PlanParams): TraceSegment | null => {
  const planned = shown.filter((delegation) =>
    isOfPlan({ delegation, delegations: view.delegations }),
  );
  const hasWaiting = plan.steps.some(
    ({ step }) =>
      !planned.some(
        (delegation) =>
          stepOfChain({ delegation, delegations: view.delegations })?.label === step.label,
      ),
  );
  const loose = shown.filter(
    (delegation) =>
      !isOfPlan({ delegation, delegations: view.delegations }) &&
      stepOfChain({ delegation, delegations: view.delegations }) === null &&
      isLooseOfOpenPlan({
        loose: delegation,
        planned,
        plan,
        hasWaiting,
        cuts: userMessageTimesOf({ view }),
      }),
  );
  if (plan.steps.length < 2 && planned.length < 2) {
    return null;
  }
  const delegations = [...planned, ...loose];
  const agentNodes = nodesOf({ view, delegations });
  const placeholders = plan.steps
    .filter(({ step }) => !agentNodes.some((node) => node.step.label === step.label))
    .map(({ step, title }) => tracePlannedNodeOf({ step, title }));
  return segmentOf({
    key: `plan-${view.tree.id}`,
    model: traceModelFrom({
      name: `Plan v${plan.revision}`,
      isPlan: true,
      nodes: [...agentNodes, ...placeholders],
    }),
    delegations,
  });
};

const chainsOf = ({ view, chain }: ChainsParams): ReadonlyArray<TraceSegment> => {
  const cuts = userMessageTimesOf({ view });
  const groups = new Map<number, AutoDelegation[]>();
  for (const delegation of chain) {
    const origin = chainRootOf({ delegation, delegations: view.delegations });
    const window = cuts.filter((cut) => cut <= origin.createdAt).length;
    groups.set(window, [...(groups.get(window) ?? []), delegation]);
  }
  return [...groups.entries()]
    .filter(([, delegations]) => delegations.length >= 2)
    .map(([window, delegations]) =>
      segmentOf({
        key: `chain-${view.tree.id}-${window}`,
        model: traceModelFrom({
          name: 'Chain',
          isPlan: false,
          nodes: nodesOf({ view, delegations }),
        }),
        delegations,
      }),
    );
};

export const traceSegmentsOf = ({ view }: Params): ReadonlyArray<TraceSegment> => {
  const shown = view.delegations.filter(
    (delegation) =>
      !delegation.isAdopted &&
      !isAutoDelegationReplaced({ delegation, delegations: view.delegations }),
  );
  const plan = tracePlanOf({ view });
  const chain = shown.filter(
    (delegation) =>
      !isOfPlan({ delegation, delegations: view.delegations }) &&
      stepOfChain({ delegation, delegations: view.delegations }) !== null,
  );
  const segments = chainsOf({ view, chain });
  const planSegment = plan === null ? null : planSegmentOf({ view, plan, shown });
  return planSegment === null ? segments : [...segments, planSegment];
};
