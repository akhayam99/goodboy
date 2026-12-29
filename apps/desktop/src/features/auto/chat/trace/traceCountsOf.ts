import type { AgentId } from '@goodboy/types';
import type { StepCounts } from '../stepCountParts';
import { traceProgressStateOf, type TraceProgressState } from './traceProgressStateOf';
import type { TraceModel } from './traceTypes';

type Params = {
  readonly trace: TraceModel;
  readonly askingIds: ReadonlyArray<AgentId>;
};

type StateParams = {
  readonly state: TraceProgressState;
};

export const traceCountsOf = ({ trace, askingIds }: Params): StepCounts => {
  const states = trace.nodes.map((node) =>
    traceProgressStateOf({ node, all: trace.nodes, askingIds }),
  );
  const countOf = ({ state }: StateParams): number =>
    states.filter((candidate) => candidate === state).length;
  return {
    total: states.length,
    done: countOf({ state: 'done' }),
    needsYou: countOf({ state: 'needsYou' }),
    failed: countOf({ state: 'failed' }),
    stopped: countOf({ state: 'stopped' }),
  };
};
