import { traceFixerOf } from './traceFixerOf';
import { traceIsOwedOf } from './traceIsOwedOf';
import type { TraceNode } from './traceTypes';

type Params = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
};

export const traceIsSettledOkOf = ({ node, all }: Params): boolean => {
  const isOpen = node.state === 'notOk' || traceIsOwedOf({ node });
  return isOpen ? traceFixerOf({ node, all }) !== null : node.state === 'done';
};
