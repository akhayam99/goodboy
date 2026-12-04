import type { TraceModel, TraceNodeState } from './traceTypes';

type Params = {
  readonly trace: TraceModel;
};

type CountParams = {
  readonly trace: TraceModel;
  readonly state: TraceNodeState;
};

const countOf = ({ trace, state }: CountParams): number =>
  trace.nodes.filter((node) => node.state === state).length;

export const traceFactsOf = ({ trace }: Params): string => {
  const counts: Readonly<Record<TraceNodeState, number>> = {
    done: countOf({ trace, state: 'done' }),
    running: countOf({ trace, state: 'running' }),
    needsYou: countOf({ trace, state: 'needsYou' }),
    notOk: countOf({ trace, state: 'notOk' }),
    waiting: countOf({ trace, state: 'waiting' }),
  };
  const total = trace.nodes.length;
  const agents = total === 1 ? '1 agent' : `${total} agents`;
  const steps = `${trace.stepNumbers.length} steps`;
  const isAllDone = counts.done === total;
  const parts = [
    trace.isPlan ? steps : null,
    agents,
    isAllDone ? 'all ok' : null,
    !isAllDone && counts.done > 0 ? `${counts.done} done` : null,
    counts.running > 0 ? `${counts.running} running` : null,
    counts.needsYou > 0 ? `${counts.needsYou} need you` : null,
    counts.notOk > 0 ? `${counts.notOk} not ok` : null,
    counts.waiting > 0 ? `${counts.waiting} waiting` : null,
  ];
  return parts.filter((part): part is string => part !== null).join(' · ');
};
