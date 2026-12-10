import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly from: string;
  readonly to: string;
};

export const paneReplace = ({ tree, from, to }: Params): PaneNode => {
  if (tree.kind === 'leaf') {
    return tree.id === from ? { kind: 'leaf', id: to } : tree;
  }
  return {
    ...tree,
    children: tree.children.map((child) => paneReplace({ tree: child, from, to })),
  };
};
