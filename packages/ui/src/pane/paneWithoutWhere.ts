import { paneNormalized } from './paneNormalized';
import type { PaneAnyLeaf, PaneNode } from './paneTree';

type LeafParams = {
  readonly leaf: PaneAnyLeaf;
};

type Params = {
  readonly tree: PaneNode;
  readonly isTarget: (params: LeafParams) => boolean;
};

const withoutIn = ({ tree, isTarget }: Params): PaneNode | null => {
  if (tree.kind !== 'split') {
    return isTarget({ leaf: tree }) ? null : tree;
  }
  const kept = tree.children.flatMap((child, index) => {
    const next = withoutIn({ tree: child, isTarget });
    return next === null ? [] : [{ child: next, weight: tree.weights[index] ?? 0 }];
  });
  if (kept.length === 0) {
    return null;
  }
  return {
    kind: 'split',
    axis: tree.axis,
    weights: kept.map((entry) => entry.weight),
    children: kept.map((entry) => entry.child),
  };
};

export const paneWithoutWhere = ({ tree, isTarget }: Params): PaneNode | null => {
  const next = withoutIn({ tree, isTarget });
  return next === null ? null : paneNormalized({ node: next });
};
