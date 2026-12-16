import type { PaneNode, PanePath } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly path: PanePath;
  readonly weights: ReadonlyArray<number>;
};

export const paneWithWeights = ({ tree, path, weights }: Params): PaneNode => {
  if (tree.kind !== 'split') {
    return tree;
  }
  const [head, ...rest] = path;
  if (head === undefined) {
    return weights.length === tree.children.length ? { ...tree, weights } : tree;
  }
  return {
    ...tree,
    children: tree.children.map((child, index) =>
      index === head ? paneWithWeights({ tree: child, path: rest, weights }) : child,
    ),
  };
};
