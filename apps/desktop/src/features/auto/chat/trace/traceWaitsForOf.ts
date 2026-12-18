import { traceIsSettledOkOf } from './traceIsSettledOkOf';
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
    (other) =>
      other.isNumbered &&
      other.step.number < node.step.number &&
      !traceIsSettledOkOf({ node: other, all }),
  );
  const last = Math.max(...earlier.map((other) => other.step.number));
  const names = [
    ...new Set(
      earlier
        .filter((other) => other.step.number === last)
        .flatMap((other) => (other.card === null ? [] : [other.card.roleLabel])),
    ),
  ];
  if (names.length > 0) {
    return `Waits for ${names.join(' and ')}`;
  }
  return earlier.length === 0 ? null : `Starts after step ${last}`;
};
