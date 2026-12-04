import { traceFixerOf } from './traceFixerOf';
import type { TraceNode } from './traceTypes';

type Params = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
};

export const traceIsSettledOkOf = ({ node, all }: Params): boolean =>
  node.state === 'done' || (node.state === 'notOk' && traceFixerOf({ node, all }) !== null);
