import { isStepOwedOf } from '../../isStepOwedOf';
import { traceFixerOf } from './traceFixerOf';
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
  const isOwed = ({ node }: NodeParams): boolean =>
    node.state === 'done' &&
    node.delegation !== null &&
    isStepOwedOf({ delegation: node.delegation });
  const clean = trace.nodes.filter((node) => !isOwed({ node }));
  const isDone = ({ node }: NodeParams): boolean =>
    isOwed({ node }) ? traceFixerOf({ node, all: clean }) !== null : node.state === 'done';
  const done = trace.nodes.filter((node) => isDone({ node }) || isFixed({ node })).length;
  const failed = trace.nodes.filter((node) => node.state === 'notOk' && !isFixed({ node })).length;
  return { total: trace.nodes.length, done, failed };
};
