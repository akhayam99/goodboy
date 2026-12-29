import { isStepOwedOf } from '../../isStepOwedOf';
import type { TraceNode } from './traceTypes';

type Params = {
  readonly node: TraceNode;
};

export const traceIsOwedOf = ({ node }: Params): boolean =>
  node.state === 'done' &&
  node.delegation !== null &&
  isStepOwedOf({ delegation: node.delegation });
