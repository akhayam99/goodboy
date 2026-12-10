import { paneNormalized } from './paneNormalized';
import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly id: string;
};

type NodeParams = {
  readonly node: PaneNode;
  readonly id: string;
};

const withoutIn = ({ node, id }: NodeParams): PaneNode | null => {
  if (node.kind === 'leaf') {
    return node.id === id ? null : node;
  }
  const kept = node.children.flatMap((child, index) => {
    const next = withoutIn({ node: child, id });
    return next === null ? [] : [{ child: next, weight: node.weights[index] ?? 0 }];
  });
  if (kept.length === 0) {
    return null;
  }
  return {
    kind: 'split',
    axis: node.axis,
    weights: kept.map((entry) => entry.weight),
    children: kept.map((entry) => entry.child),
  };
};

export const paneRemove = ({ tree, id }: Params): PaneNode | null => {
  const next = withoutIn({ node: tree, id });
  return next === null ? null : paneNormalized({ node: next });
};
