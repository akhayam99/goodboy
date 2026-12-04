import type { TraceNode } from './traceTypes';

type Params = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
};

export const traceFixerOf = ({ node, all }: Params): TraceNode | null =>
  all.find(
    (other) =>
      other.state === 'done' &&
      other.isNumbered &&
      node.settledAt !== null &&
      other.createdAt >= node.settledAt &&
      other.step.number >= node.step.number,
  ) ?? null;
