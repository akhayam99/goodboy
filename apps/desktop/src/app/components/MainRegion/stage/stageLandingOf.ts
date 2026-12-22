import {
  paneLeavesOf,
  paneRectsOf,
  paneSwap,
  type PaneDropTarget,
  type PaneNode,
  type PaneZone,
} from '@goodboy/ui';
import { stageEdgeTreeOf } from './stageEdgeTreeOf';

type PageWidthParams = {
  readonly tree: PaneNode;
  readonly width: number;
  readonly height: number;
};

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string | null;
  readonly draggedId: string;
  readonly zone: PaneZone;
  readonly origin: { readonly x: number; readonly y: number };
  readonly width: number;
  readonly height: number;
  readonly pageWidthOf?: (params: PageWidthParams) => number;
};

export const stageLandingOf = ({
  tree,
  anchorId,
  draggedId,
  zone,
  origin,
  width,
  height,
  pageWidthOf,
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
  const nextWidth = pageWidthOf === undefined ? width : pageWidthOf({ tree: next, width, height });
  return paneRectsOf({ tree: next, width: nextWidth, height }).map(({ id, ...rect }) => ({
    id,
    rect: { ...rect, x: rect.x + origin.x, y: rect.y + origin.y },
  }));
};
