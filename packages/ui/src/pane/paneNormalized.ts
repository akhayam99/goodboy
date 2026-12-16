import type { PaneNode } from './paneTree';

type Params = {
  readonly node: PaneNode;
};

export const paneNormalized = ({ node }: Params): PaneNode => {
  if (node.kind !== 'split') {
    return node;
  }
  const entries = node.children.map((child, index) => ({
    child: paneNormalized({ node: child }),
    weight: node.weights[index] ?? 0,
  }));
  const flat = entries.flatMap(({ child, weight }) => {
    if (child.kind === 'split' && child.axis === node.axis) {
      return child.children.map((grand, index) => ({
        child: grand,
        weight: weight * (child.weights[index] ?? 0),
      }));
    }
    return [{ child, weight }];
  });
  const [only] = flat;
  if (flat.length === 1 && only !== undefined) {
    return only.child;
  }
  const total = flat.reduce((sum, entry) => sum + entry.weight, 0);
  const share = total > 0 ? total : 1;
  return {
    kind: 'split',
    axis: node.axis,
    weights: flat.map((entry) => (total > 0 ? entry.weight / share : 1 / flat.length)),
    children: flat.map((entry) => entry.child),
  };
};
