import type { PaneNode, PaneToolLeaf } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
};

export const paneToolsOf = ({ tree }: Params): ReadonlyArray<PaneToolLeaf> => {
  if (tree === null || tree.kind === 'leaf') {
    return [];
  }
  if (tree.kind === 'tool') {
    return [tree];
  }
  return tree.children.flatMap((child) => paneToolsOf({ tree: child }));
};
