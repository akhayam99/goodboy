import {
  paneInsertBeside,
  paneLeavesOf,
  paneRemove,
  type PaneNode,
  type PaneSide,
} from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string;
  readonly draggedId: string;
  readonly side: PaneSide;
};

export const stageEdgeTreeOf = ({ tree, anchorId, draggedId, side }: Params): PaneNode | null => {
  const base: PaneNode = tree ?? { kind: 'leaf', id: anchorId };
  const without = paneLeavesOf({ tree: base }).some((leaf) => leaf.id === draggedId)
    ? paneRemove({ tree: base, id: draggedId })
    : base;
  if (without === null) {
    return null;
  }
  return paneInsertBeside({ tree: without, anchorId, id: draggedId, side });
};
