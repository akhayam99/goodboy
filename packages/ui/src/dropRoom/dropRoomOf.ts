import type { PaneRect, PaneSide } from '../pane/paneTree';

export type DropRoomCell = {
  readonly id: string;
  readonly rect: PaneRect;
};

export type DropRoom = {
  readonly id: string;
  readonly from: PaneRect;
  readonly to: PaneRect;
};

type Params = {
  readonly cells: ReadonlyArray<DropRoomCell>;
  readonly landing: PaneRect;
  readonly side: PaneSide;
};

type CutParams = {
  readonly rect: PaneRect;
  readonly landing: PaneRect;
  readonly side: PaneSide;
};

const MIN_OVERLAP_PX = 1;

const isOverlap = ({ rect, landing }: Pick<CutParams, 'rect' | 'landing'>): boolean =>
  Math.min(rect.x + rect.width, landing.x + landing.width) - Math.max(rect.x, landing.x) >
    MIN_OVERLAP_PX &&
  Math.min(rect.y + rect.height, landing.y + landing.height) - Math.max(rect.y, landing.y) >
    MIN_OVERLAP_PX;

const cutOf = ({ rect, landing, side }: CutParams): PaneRect => {
  if (side === 'left') {
    const x = Math.max(rect.x, landing.x + landing.width);
    return { ...rect, x, width: rect.x + rect.width - x };
  }
  if (side === 'right') {
    return { ...rect, width: Math.min(rect.width, landing.x - rect.x) };
  }
  if (side === 'top') {
    const y = Math.max(rect.y, landing.y + landing.height);
    return { ...rect, y, height: rect.y + rect.height - y };
  }
  return { ...rect, height: Math.min(rect.height, landing.y - rect.y) };
};

type FacingParams = {
  readonly rect: PaneRect;
  readonly landing: PaneRect;
  readonly side: PaneSide;
};

const facingOf = ({ rect, landing, side }: FacingParams): PaneSide => {
  const isAcross = side === 'left' || side === 'right';
  const cellMid = isAcross ? rect.x + rect.width / 2 : rect.y + rect.height / 2;
  const landingMid = isAcross ? landing.x + landing.width / 2 : landing.y + landing.height / 2;
  if (isAcross) {
    return cellMid > landingMid ? 'left' : 'right';
  }
  return cellMid > landingMid ? 'top' : 'bottom';
};

export const dropRoomOf = ({ cells, landing, side }: Params): ReadonlyArray<DropRoom> =>
  cells.flatMap(({ id, rect }) => {
    if (!isOverlap({ rect, landing })) {
      return [];
    }
    const to = cutOf({ rect, landing, side: facingOf({ rect, landing, side }) });
    if (to.width <= 0 || to.height <= 0) {
      return [];
    }
    return [{ id, from: rect, to }];
  });
