import { paneRectsOf, type PaneLeafRect } from './paneRectsOf';
import type { PaneNode, PaneSide } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
  readonly fromId: string;
  readonly side: PaneSide;
};

type OverlapParams = {
  readonly first: PaneLeafRect;
  readonly second: PaneLeafRect;
  readonly isHorizontal: boolean;
};

const REFERENCE_PX = 1000;

type DistanceParams = {
  readonly rect: PaneLeafRect;
};

const overlapOf = ({ first, second, isHorizontal }: OverlapParams): number =>
  isHorizontal
    ? Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y)
    : Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x);

export const paneNeighbourOf = ({ tree, fromId, side }: Params): string | null => {
  const rects = paneRectsOf({ tree, width: REFERENCE_PX, height: REFERENCE_PX });
  const from = rects.find((rect) => rect.id === fromId);
  if (from === undefined) {
    return null;
  }
  const isHorizontal = side === 'left' || side === 'right';
  const candidates = rects
    .filter((rect) => rect.id !== fromId)
    .filter((rect) => {
      if (side === 'left') {
        return rect.x + rect.width <= from.x + 1;
      }
      if (side === 'right') {
        return rect.x >= from.x + from.width - 1;
      }
      if (side === 'top') {
        return rect.y + rect.height <= from.y + 1;
      }
      return rect.y >= from.y + from.height - 1;
    })
    .filter((rect) => overlapOf({ first: from, second: rect, isHorizontal }) > 0);
  const distanceOf = ({ rect }: DistanceParams): number => {
    if (side === 'left') {
      return from.x - (rect.x + rect.width);
    }
    if (side === 'right') {
      return rect.x - (from.x + from.width);
    }
    if (side === 'top') {
      return from.y - (rect.y + rect.height);
    }
    return rect.y - (from.y + from.height);
  };
  const [nearest] = [...candidates].sort((first, second) => {
    const gap = distanceOf({ rect: first }) - distanceOf({ rect: second });
    if (gap !== 0) {
      return gap;
    }
    return (
      overlapOf({ first: from, second, isHorizontal }) -
      overlapOf({ first: from, second: first, isHorizontal })
    );
  });
  return nearest?.id ?? null;
};
