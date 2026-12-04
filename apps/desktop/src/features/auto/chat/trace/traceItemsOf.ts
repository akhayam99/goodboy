import type { TraceItem, TraceNode } from './traceTypes';

type Params = {
  readonly nodes: ReadonlyArray<TraceNode>;
};

type HandoffParams = {
  readonly group: ReadonlyArray<TraceNode>;
};

const handoffTextOf = ({ group }: HandoffParams): string | null => {
  const finished = group
    .filter((node) => node.state === 'done')
    .sort((first, second) => (second.settledAt ?? 0) - (first.settledAt ?? 0));
  for (const node of finished) {
    const text = node.notes[0] ?? node.said;
    if (text !== null) {
      return text;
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
    const text = previous === undefined ? null : handoffTextOf({ group: previous });
    const isStarted = group.some((node) => node.state !== 'waiting');
    if (text !== null && isStarted) {
      items.push({
        kind: 'handoff',
        key: `handoff-${group[0]?.key ?? index}`,
        to: group
          .filter((node) => node.isNumbered)
          .map((node) => node.step.label)
          .join(', '),
        text,
      });
    }
    for (const node of group) {
      if (node.planChange !== null && node.planChange !== shownChange) {
        shownChange = node.planChange;
        items.push({ kind: 'lead', key: `lead-${node.key}`, text: node.planChange });
      }
      items.push({ kind: 'node', key: node.key, node });
    }
  });
  return items;
};
