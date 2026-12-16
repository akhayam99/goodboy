import type { PaneLeaf, PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
};

export const paneLeavesOf = ({ tree }: Params): ReadonlyArray<PaneLeaf> => {
  if (tree === null || tree.kind === 'tool') {
    return [];
  }
  if (tree.kind === 'leaf') {
    return [tree];
  }
  return tree.children.flatMap((child) => paneLeavesOf({ tree: child }));
};
