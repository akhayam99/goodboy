import { paneHalfOf } from './paneHalfOf';
import type { PaneSeam } from './paneMarksOf';
import type { PaneRect, PaneSide } from './paneTree';
import { paneZoneKeyOf } from './paneZoneKeyOf';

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
  readonly seams: ReadonlyArray<PaneSeam>;
  readonly x: number;
  readonly y: number;
  readonly previous: PaneZone | null;
};

type ContainsParams = {
  readonly rect: PaneRect;
  readonly x: number;
  readonly y: number;
};

type BandParams = {
  readonly size: number;
};

type CellPointParams = {
  readonly cell: PaneCellBox;
  readonly x: number;
  readonly y: number;
};

type HitParams = {
  readonly zone: PaneZone;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly seams: ReadonlyArray<PaneSeam>;
};

const BAND_RATIO = 0.25;
const BAND_MIN_PX = 56;
const BAND_MAX_PX = 160;
const HYSTERESIS_PX = 8;

export const PANE_SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

const isRectHit = ({ rect, x, y }: ContainsParams): boolean =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

const bandOf = ({ size }: BandParams): number =>
  Math.min(BAND_MAX_PX, Math.max(BAND_MIN_PX, size * BAND_RATIO));

const cellZoneAt = ({ cell, x, y }: CellPointParams): PaneZone => {
  const { rect } = cell;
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
  return {
    kind: 'edge',
    anchorId: cell.id,
    side: nearest.side,
    rect: paneHalfOf({ rect, side: nearest.side }),
  };
};

const hitOf = ({ zone, cells, seams }: HitParams): PaneRect | null => {
  if (zone.kind === 'swap') {
    const target = cells.find((cell) => cell.id === zone.targetId)?.rect;
    if (target === undefined) {
      return null;
    }
    const insetX = bandOf({ size: target.width });
    const insetY = bandOf({ size: target.height });
    return {
      x: target.x + insetX,
      y: target.y + insetY,
      width: Math.max(0, target.width - insetX * 2),
      height: Math.max(0, target.height - insetY * 2),
    };
  }
  const key = paneZoneKeyOf({ zone });
  const seam = seams.find((entry) => paneZoneKeyOf({ zone: entry.zone }) === key);
  if (seam !== undefined) {
    return seam.hit;
  }
  const rect = cells.find((cell) => cell.id === zone.anchorId)?.rect;
  if (rect === undefined) {
    return null;
  }
  const bandX = bandOf({ size: rect.width });
  const bandY = bandOf({ size: rect.height });
  if (zone.side === 'left') {
    return { ...rect, width: bandX };
  }
  if (zone.side === 'right') {
    return { ...rect, x: rect.x + rect.width - bandX, width: bandX };
  }
  if (zone.side === 'top') {
    return { ...rect, height: bandY };
  }
  return { ...rect, y: rect.y + rect.height - bandY, height: bandY };
};

export const paneZoneAt = ({ cells, seams, x, y, previous }: Params): PaneZone | null => {
  const seam = seams.find((entry) => isRectHit({ rect: entry.hit, x, y }));
  const cell = cells.find((candidate) => isRectHit({ rect: candidate.rect, x, y }));
  if (seam === undefined && cell === undefined) {
    return null;
  }
  const fresh = cell === undefined ? null : cellZoneAt({ cell, x, y });
  const twin =
    fresh === null || fresh.kind !== 'edge'
      ? undefined
      : seams.find(
          (entry) => entry.twin.anchorId === fresh.anchorId && entry.twin.side === fresh.side,
        );
  const zone = seam?.zone ?? twin?.zone ?? fresh;
  if (zone === null) {
    return null;
  }
  if (previous === null || paneZoneKeyOf({ zone: previous }) === paneZoneKeyOf({ zone })) {
    return zone;
  }
  const held = hitOf({ zone: previous, cells, seams });
  if (held === null) {
    return zone;
  }
  const isHeld = isRectHit({
    rect: {
      x: held.x - HYSTERESIS_PX,
      y: held.y - HYSTERESIS_PX,
      width: held.width + HYSTERESIS_PX * 2,
      height: held.height + HYSTERESIS_PX * 2,
    },
    x,
    y,
  });
  return isHeld ? previous : zone;
};
