import { traceIsSettledOkOf } from './traceIsSettledOkOf';
import type { TraceModel, TraceNode, TraceNodeState } from './traceTypes';

type Params = {
  readonly trace: TraceModel;
  readonly isAwaitingApproval: boolean;
};

type CountParams = {
  readonly trace: TraceModel;
  readonly state: TraceNodeState;
};

type NodeParams = {
  readonly trace: TraceModel;
  readonly node: TraceNode;
};

const isFixed = ({ trace, node }: NodeParams): boolean =>
  node.state === 'notOk' && traceIsSettledOkOf({ node, all: trace.nodes });

const traceStateCountOf = ({ trace, state }: CountParams): number =>
  trace.nodes.filter((node) => node.state === state && !isFixed({ trace, node })).length;

export const traceFactsOf = ({ trace, isAwaitingApproval }: Params): string => {
  const agentNodes = trace.nodes.filter((node) => node.delegation !== null);
  const fixed = agentNodes.filter((node) => isFixed({ trace, node })).length;
  const done = traceStateCountOf({ trace, state: 'done' }) + fixed;
  const running = traceStateCountOf({ trace, state: 'running' });
  const needsYou = traceStateCountOf({ trace, state: 'needsYou' });
  const notOk = traceStateCountOf({ trace, state: 'notOk' });
  const waiting = traceStateCountOf({ trace, state: 'waiting' });
  const isAllDone = done === trace.nodes.length;
  const total = trace.nodes.length;
  if (trace.isPlan && agentNodes.length === 0) {
    return `${trace.stepNumbers.length} steps · ${isAwaitingApproval ? 'waiting for approval' : 'starting'}`;
  }
  const parts = [
    trace.isPlan ? `${trace.stepNumbers.length} steps` : null,
    total === 1 ? '1 agent' : `${total} agents`,
    isAllDone ? 'all ok' : null,
    !isAllDone && done > 0 ? `${done} done` : null,
    running > 0 ? `${running} running` : null,
    needsYou > 0 ? `${needsYou} needs you` : null,
    notOk > 0 ? `${notOk} not ok` : null,
    waiting > 0 ? `${waiting} waiting` : null,
  ];
  return parts.filter((part): part is string => part !== null).join(' · ');
};
