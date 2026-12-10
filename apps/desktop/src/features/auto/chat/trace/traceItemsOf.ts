import type { TraceItem, TraceNode } from './traceTypes';

type Params = {
  readonly nodes: ReadonlyArray<TraceNode>;
};

export const traceItemsOf = ({ nodes }: Params): ReadonlyArray<TraceItem> => {
  const items: TraceItem[] = [];
  let shownChange: string | null = null;
  for (const node of nodes) {
    if (node.planChange !== null && node.planChange !== shownChange) {
      shownChange = node.planChange;
      items.push({ kind: 'lead', key: `lead-${node.key}`, text: node.planChange });
    }
    items.push({ kind: 'node', key: node.key, node });
  }
  return items;
};
