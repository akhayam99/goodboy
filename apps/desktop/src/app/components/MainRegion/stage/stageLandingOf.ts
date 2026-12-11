import {
  paneLeavesOf,
  paneRectsOf,
  paneSwap,
  type PaneDropTarget,
  type PaneNode,
  type PaneZone,
} from '@goodboy/ui';
import { stageEdgeTreeOf } from './stageEdgeTreeOf';

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string | null;
  readonly draggedId: string;
  readonly zone: PaneZone;
  readonly origin: { readonly x: number; readonly y: number };
  readonly width: number;
  readonly height: number;
};

export const stageLandingOf = ({
  tree,
  anchorId,
  draggedId,
  zone,
  origin,
  width,
  height,
}: Params): ReturnType<PaneDropTarget['landing']> => {
  if (anchorId === null) {
    return null;
  }
  const isOnStage = tree !== null && paneLeavesOf({ tree }).some((leaf) => leaf.id === draggedId);
  const next =
    zone.kind === 'edge'
      ? stageEdgeTreeOf({ tree, anchorId: zone.anchorId, draggedId, side: zone.side })
      : tree !== null && isOnStage
        ? paneSwap({ tree, first: zone.targetId, second: draggedId })
        : null;
  if (next === null) {
    return null;
  }
  return paneRectsOf({ tree: next, width, height }).map(({ id, ...rect }) => ({
    id,
    rect: { ...rect, x: rect.x + origin.x, y: rect.y + origin.y },
  }));
};
