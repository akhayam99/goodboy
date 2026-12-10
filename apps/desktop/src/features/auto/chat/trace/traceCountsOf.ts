import { traceIsSettledOkOf } from './traceIsSettledOkOf';
import type { TraceModel, TraceNode } from './traceTypes';

type Params = {
  readonly trace: TraceModel;
};

type NodeParams = {
  readonly node: TraceNode;
};

export type TraceCounts = Readonly<{
  total: number;
  done: number;
  failed: number;
}>;

export const traceCountsOf = ({ trace }: Params): TraceCounts => {
  const isFixed = ({ node }: NodeParams): boolean =>
    node.state === 'notOk' && traceIsSettledOkOf({ node, all: trace.nodes });
  const done = trace.nodes.filter((node) => node.state === 'done' || isFixed({ node })).length;
  const failed = trace.nodes.filter((node) => node.state === 'notOk' && !isFixed({ node })).length;
  return { total: trace.nodes.length, done, failed };
};
