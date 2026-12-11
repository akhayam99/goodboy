import { dropSlotRectOf } from '../dropRoom/dropSlotRectOf';
import { paneHalfOf } from './paneHalfOf';
import type { PaneRect, PaneSide } from './paneTree';

export type PaneCellBox = {
  readonly id: string;
  readonly rect: PaneRect;
};

export type PaneZone =
  | {
      readonly kind: 'edge';
      readonly anchorId: string;
      readonly side: PaneSide;
      readonly rect: PaneRect;
    }
  | { readonly kind: 'swap'; readonly targetId: string; readonly rect: PaneRect };

type Params = {
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly x: number;
  readonly y: number;
};

type ContainsParams = {
  readonly rect: PaneRect;
  readonly x: number;
  readonly y: number;
};

const BAND_RATIO = 0.25;
const BAND_MIN_PX = 56;
const BAND_MAX_PX = 160;

export const PANE_SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

const isRectHit = ({ rect, x, y }: ContainsParams): boolean =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

type BandParams = {
  readonly size: number;
};

const bandOf = ({ size }: BandParams): number =>
  Math.min(BAND_MAX_PX, Math.max(BAND_MIN_PX, size * BAND_RATIO));

type EdgeParams = {
  readonly cell: PaneCellBox;
  readonly side: PaneSide;
};

const edgeOf = ({ cell, side }: EdgeParams): PaneZone => ({
  kind: 'edge',
  anchorId: cell.id,
  side,
  rect: paneHalfOf({ rect: cell.rect, side }),
});

export const paneZoneAt = ({ cells, x, y }: Params): PaneZone | null => {
  const cell = cells.find((candidate) => isRectHit({ rect: candidate.rect, x, y }));
  if (cell === undefined) {
    return null;
  }
  const { rect } = cell;
  const slotSide = PANE_SIDES.find((side) =>
    isRectHit({ rect: dropSlotRectOf({ bounds: rect, side }), x, y }),
  );
  if (slotSide !== undefined) {
    return edgeOf({ cell, side: slotSide });
  }
  if (isRectHit({ rect: dropSlotRectOf({ bounds: rect, side: null }), x, y })) {
    return { kind: 'swap', targetId: cell.id, rect };
  }
  const bandX = bandOf({ size: rect.width });
  const bandY = bandOf({ size: rect.height });
  const reach: ReadonlyArray<{ readonly side: PaneSide; readonly depth: number }> = [
    { side: 'left', depth: (x - rect.x) / bandX },
    { side: 'right', depth: (rect.x + rect.width - x) / bandX },
    { side: 'top', depth: (y - rect.y) / bandY },
    { side: 'bottom', depth: (rect.y + rect.height - y) / bandY },
  ];
  const [nearest] = reach.filter((entry) => entry.depth <= 1).sort((a, b) => a.depth - b.depth);
  if (nearest === undefined) {
    return { kind: 'swap', targetId: cell.id, rect };
  }
  return edgeOf({ cell, side: nearest.side });
};
