import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly first: string;
  readonly second: string;
};

export const paneSwap = ({ tree, first, second }: Params): PaneNode => {
  if (tree.kind === 'leaf') {
    if (tree.id === first) {
      return { kind: 'leaf', id: second };
    }
    return tree.id === second ? { kind: 'leaf', id: first } : tree;
  }
  return {
    ...tree,
    children: tree.children.map((child) => paneSwap({ tree: child, first, second })),
  };
};
