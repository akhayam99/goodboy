import { paneLeafIdOf } from './paneLeafIdOf';
import type { PaneAnyLeaf, PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly id: string;
};

export const paneNodeOf = ({ tree, id }: Params): PaneAnyLeaf | null => {
  if (tree.kind !== 'split') {
    return paneLeafIdOf({ node: tree }) === id ? tree : null;
  }
  for (const child of tree.children) {
    const found = paneNodeOf({ tree: child, id });
    if (found !== null) {
      return found;
    }
  }
  return null;
};
