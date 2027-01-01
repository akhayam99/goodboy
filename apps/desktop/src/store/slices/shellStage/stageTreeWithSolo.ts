import { paneLeavesOf, paneReplace, paneToolsOf, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
  readonly soloId: string | null;
};

export const stageTreeWithSolo = ({ tree, soloId }: Params): PaneNode | null => {
  if (tree === null || soloId === null || paneToolsOf({ tree }).length === 0) {
    return tree;
  }
  const [first, second] = paneLeavesOf({ tree });
  return first === undefined || second !== undefined || first.id === soloId
    ? tree
    : paneReplace({ tree, from: first.id, to: soloId });
};
