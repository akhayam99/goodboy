import type { RunGraph, RunGraphRow } from '../../../../auto/graph/runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
  readonly graph: Pick<RunGraph, 'rowByKey'>;
};

export const laneParentKeyOf = ({ row, graph }: Params): string | null => {
  const seen = new Set([row.key]);
  let top = row;
  while (top.parentKey !== null && !seen.has(top.parentKey)) {
    const parent = graph.rowByKey.get(top.parentKey);
    if (parent === undefined || parent.requestIndex !== row.requestIndex) {
      break;
    }
    seen.add(parent.key);
    top = parent;
  }
  return top.key === row.key ? null : top.key;
};
