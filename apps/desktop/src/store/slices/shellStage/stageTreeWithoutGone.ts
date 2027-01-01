import { stagePlaceIdOf } from './stagePlaceIdOf';
import { paneLeavesOf, paneRemove, paneToolsOf, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode;
  readonly liveIds: ReadonlySet<string>;
};

type Pruned = {
  readonly tree: PaneNode | null;
  readonly goneCount: number;
};

export const stageTreeWithoutGone = ({ tree, liveIds }: Params): Pruned => {
  const leaves = paneLeavesOf({ tree });
  const missing = leaves.filter(({ id }) => !liveIds.has(id) && stagePlaceIdOf({ id }) === null);
  const isKeepingOne = missing.length === leaves.length && paneToolsOf({ tree }).length > 0;
  const gone = isKeepingOne ? missing.slice(1) : missing;
  return {
    tree: gone.reduce<PaneNode | null>(
      (current, leaf) => (current === null ? null : paneRemove({ tree: current, id: leaf.id })),
      tree,
    ),
    goneCount: gone.length,
  };
};
