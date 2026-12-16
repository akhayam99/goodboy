import { paneLeafIdOf } from './paneLeafIdOf';
import { paneNodeOf } from './paneNodeOf';
import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly first: string;
  readonly second: string;
};

type MapParams = Params & {
  readonly firstNode: PaneNode;
  readonly secondNode: PaneNode;
};

const swapIn = ({ tree, first, second, firstNode, secondNode }: MapParams): PaneNode => {
  if (tree.kind !== 'split') {
    const id = paneLeafIdOf({ node: tree });
    if (id === first) {
      return secondNode;
    }
    return id === second ? firstNode : tree;
  }
  return {
    ...tree,
    children: tree.children.map((child) =>
      swapIn({ tree: child, first, second, firstNode, secondNode }),
    ),
  };
};

export const paneSwap = ({ tree, first, second }: Params): PaneNode => {
  const firstNode = paneNodeOf({ tree, id: first });
  const secondNode = paneNodeOf({ tree, id: second });
  if (firstNode === null || secondNode === null) {
    return tree;
  }
  return swapIn({ tree, first, second, firstNode, secondNode });
};
