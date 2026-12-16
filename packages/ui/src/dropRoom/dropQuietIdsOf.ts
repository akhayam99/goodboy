import type { PaneRect } from '../pane/paneTree';

export type DropQuietItem = {
  readonly id: string;
  readonly ownerId: string | null;
  readonly rect: PaneRect;
};

export type DropQuietPointer = {
  readonly x: number;
  readonly y: number;
};

type Params = {
  readonly items: ReadonlyArray<DropQuietItem>;
  readonly pointer: DropQuietPointer | null;
  readonly ownerId: string | null;
  readonly hoverId: string | null;
  readonly total?: number;
};

type DistanceParams = {
  readonly rect: PaneRect;
  readonly pointer: DropQuietPointer;
};

export const DROP_FEW_TARGETS = 3;
export const DROP_NEAR_PX = 160;
export const DROP_QUIET_MAX = 4;

const distanceOf = ({ rect, pointer }: DistanceParams): number => {
  const dx = Math.max(rect.x - pointer.x, 0, pointer.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - pointer.y, 0, pointer.y - (rect.y + rect.height));
  return Math.hypot(dx, dy);
};

export const dropQuietIdsOf = ({
  items,
  pointer,
  ownerId,
  hoverId,
  total = items.length,
}: Params): ReadonlySet<string> => {
  if (pointer === null || total <= DROP_FEW_TARGETS) {
    return new Set(items.map((item) => item.id));
  }
  const near = items
    .map((item) => ({
      id: item.id,
      isOwn: ownerId !== null && item.ownerId === ownerId,
      distance: distanceOf({ rect: item.rect, pointer }),
    }))
    .filter((entry) => entry.id !== hoverId && (entry.isOwn || entry.distance <= DROP_NEAR_PX))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, DROP_QUIET_MAX);
  return new Set(near.map((entry) => entry.id));
};
