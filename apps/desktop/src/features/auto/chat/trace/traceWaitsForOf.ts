import type { TraceNode } from './traceTypes';

type Params = {
  readonly node: TraceNode;
  readonly all: ReadonlyArray<TraceNode>;
};

export const traceWaitsForOf = ({ node, all }: Params): string | null => {
  if (!node.isNumbered) {
    return null;
  }
  const earlier = all.filter(
    (other) => other.isNumbered && other.step.number < node.step.number && other.state !== 'done',
  );
  const last = Math.max(...earlier.map((other) => other.step.number));
  const names = [
    ...new Set(
      earlier
        .filter((other) => other.step.number === last)
        .flatMap((other) => (other.card === null ? [] : [other.card.roleLabel])),
    ),
  ];
  return names.length === 0 ? null : `Waits for ${names.join(' and ')}`;
};
