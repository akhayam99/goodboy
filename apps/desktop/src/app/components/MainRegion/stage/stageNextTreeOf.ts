import { paneLeavesOf, paneSwap, type PaneNode, type PaneZone } from '@goodboy/ui';
import { stageEdgeTreeOf } from './stageEdgeTreeOf';

type Params = {
  readonly tree: PaneNode | null;
  readonly draggedId: string;
  readonly zone: PaneZone;
};

export const stageNextTreeOf = ({ tree, draggedId, zone }: Params): PaneNode | null => {
  if (zone.kind === 'edge') {
    return stageEdgeTreeOf({ tree, anchorId: zone.anchorId, draggedId, side: zone.side });
  }
  const isOnStage = tree !== null && paneLeavesOf({ tree }).some((leaf) => leaf.id === draggedId);
  return tree !== null && isOnStage
    ? paneSwap({ tree, first: zone.targetId, second: draggedId })
    : null;
};
