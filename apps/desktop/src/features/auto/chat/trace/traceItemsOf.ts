import type { TraceIncoming, TraceItem, TraceNode } from './traceTypes';

type Params = {
  readonly nodes: ReadonlyArray<TraceNode>;
};

type HandoffParams = {
  readonly group: ReadonlyArray<TraceNode>;
};

const handoffOf = ({ group }: HandoffParams): TraceIncoming | null => {
  const finished = group
    .filter((node) => node.state === 'done')
    .sort((first, second) => (second.settledAt ?? 0) - (first.settledAt ?? 0));
  for (const node of finished) {
    const text = node.notes[0] ?? node.said;
    if (text !== null) {
      return { from: node.step.label, text };
    }
  }
  return null;
};

export const traceItemsOf = ({ nodes }: Params): ReadonlyArray<TraceItem> => {
  const groups: TraceNode[][] = [];
  for (const node of nodes) {
    const last = groups[groups.length - 1];
    if (last !== undefined && last[0]?.step.number === node.step.number) {
      last.push(node);
      continue;
    }
    groups.push([node]);
  }
  const items: TraceItem[] = [];
  let shownChange: string | null = null;
  groups.forEach((group, index) => {
    const previous = groups[index - 1];
    const handoff = previous === undefined ? null : handoffOf({ group: previous });
    const isStarted = group.some((node) => node.state !== 'waiting');
    for (const node of group) {
      if (node.planChange !== null && node.planChange !== shownChange) {
        shownChange = node.planChange;
        items.push({ kind: 'lead', key: `lead-${node.key}`, text: node.planChange });
      }
      items.push({
        kind: 'node',
        key: node.key,
        node,
        incoming: isStarted && node.state !== 'waiting' ? handoff : null,
      });
    }
  });
  return items;
};
