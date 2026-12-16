import { dropEdgeBarOf } from '../dropRoom/dropEdgeBarOf';
import type { PaneDropRequest, PaneJudgement, PaneLanding } from './paneDropTarget';
import { paneHalfOf } from './paneHalfOf';
import type { PaneRect, PaneSide } from './paneTree';
import { PANE_SIDES, type PaneCellBox, type PaneZone } from './paneZoneAt';
import { paneZoneKeyOf } from './paneZoneKeyOf';

export type PaneMark = {
  readonly id: string;
  readonly zone: PaneZone;
  readonly bar: PaneRect | null;
  readonly isSeam: boolean;
};

export type PaneSeam = {
  readonly zone: PaneZone;
  readonly hit: PaneRect;
  readonly twin: { readonly anchorId: string; readonly side: PaneSide };
};

export type PaneMarkSet = {
  readonly marks: ReadonlyArray<PaneMark>;
  readonly seams: ReadonlyArray<PaneSeam>;
};

type Params = {
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly id: string;
  readonly judge: (params: PaneDropRequest) => PaneJudgement;
  readonly landing: (params: PaneDropRequest) => ReadonlyArray<PaneLanding> | null;
};

type PairParams = {
  readonly first: PaneCellBox;
  readonly second: PaneCellBox;
};

type Pair = {
  readonly first: PaneCellBox;
  readonly firstSide: PaneSide;
  readonly second: PaneCellBox;
  readonly secondSide: PaneSide;
  readonly hit: PaneRect;
  readonly bar: PaneRect;
};

type SameParams = {
  readonly first: ReadonlyArray<PaneLanding> | null;
  readonly second: ReadonlyArray<PaneLanding> | null;
};

type ZoneParams = {
  readonly zone: PaneZone;
};

type EdgeParams = {
  readonly cell: PaneCellBox;
  readonly side: PaneSide;
};

const edgeZoneOf = ({ cell, side }: EdgeParams): PaneZone => ({
  kind: 'edge',
  anchorId: cell.id,
  side,
  rect: paneHalfOf({ rect: cell.rect, side }),
});

const SEAM_MAX_GAP_PX = 24;
const SEAM_MAGNET_PX = 20;
const SAME_PX = 1;
const BAR_PROBE_PX = 11;

type Span = {
  readonly from: number;
  readonly to: number;
};

type OverlapParams = {
  readonly first: Span;
  readonly second: Span;
};

const spanOverlapOf = ({ first, second }: OverlapParams) => {
  const start = Math.max(first.from, second.from);
  const end = Math.min(first.to, second.to);
  return { start, length: end - start };
};

const pairOf = ({ first, second }: PairParams): Pair | null => {
  const a = first.rect;
  const b = second.rect;
  const columns = spanOverlapOf({
    first: { from: a.y, to: a.y + a.height },
    second: { from: b.y, to: b.y + b.height },
  });
  const gapX = b.x - (a.x + a.width);
  if (columns.length > 0 && gapX >= 0 && gapX <= SEAM_MAX_GAP_PX) {
    const centre = a.x + a.width + gapX / 2;
    const bounds = {
      x: centre - BAR_PROBE_PX / 2,
      y: columns.start,
      width: BAR_PROBE_PX,
      height: columns.length,
    };
    return {
      first,
      firstSide: 'right',
      second,
      secondSide: 'left',
      hit: {
        x: a.x + a.width - SEAM_MAGNET_PX,
        y: columns.start,
        width: gapX + SEAM_MAGNET_PX * 2,
        height: columns.length,
      },
      bar: dropEdgeBarOf({ bounds, side: 'left' }),
    };
  }
  const rows = spanOverlapOf({
    first: { from: a.x, to: a.x + a.width },
    second: { from: b.x, to: b.x + b.width },
  });
  const gapY = b.y - (a.y + a.height);
  if (rows.length > 0 && gapY >= 0 && gapY <= SEAM_MAX_GAP_PX) {
    const centre = a.y + a.height + gapY / 2;
    const bounds = {
      x: rows.start,
      y: centre - BAR_PROBE_PX / 2,
      width: rows.length,
      height: BAR_PROBE_PX,
    };
    return {
      first,
      firstSide: 'bottom',
      second,
      secondSide: 'top',
      hit: {
        x: rows.start,
        y: a.y + a.height - SEAM_MAGNET_PX,
        width: rows.length,
        height: gapY + SEAM_MAGNET_PX * 2,
      },
      bar: dropEdgeBarOf({ bounds, side: 'top' }),
    };
  }
  return null;
};

const isSameResult = ({ first, second }: SameParams): boolean => {
  if (first === null || second === null || first.length !== second.length) {
    return false;
  }
  return first.every((entry) => {
    const other = second.find((candidate) => candidate.id === entry.id);
    return (
      other !== undefined &&
      Math.abs(other.rect.x - entry.rect.x) <= SAME_PX &&
      Math.abs(other.rect.y - entry.rect.y) <= SAME_PX &&
      Math.abs(other.rect.width - entry.rect.width) <= SAME_PX &&
      Math.abs(other.rect.height - entry.rect.height) <= SAME_PX
    );
  });
};

export const paneMarksOf = ({ cells, id, judge, landing }: Params): PaneMarkSet => {
  const requestOf = ({ zone }: ZoneParams): PaneDropRequest => ({ id, zone });
  const isAllowed = ({ zone }: ZoneParams): boolean => judge(requestOf({ zone })).isAllowed;

  const merged = new Set<string>();
  const seams: PaneSeam[] = [];
  const seamMarks: PaneMark[] = [];
  for (const first of cells) {
    for (const second of cells) {
      const pair = first.id === second.id ? null : pairOf({ first, second });
      if (pair === null) {
        continue;
      }
      const zone = edgeZoneOf({ cell: pair.first, side: pair.firstSide });
      const twinZone = edgeZoneOf({ cell: pair.second, side: pair.secondSide });
      const isSame =
        isAllowed({ zone }) &&
        isAllowed({ zone: twinZone }) &&
        isSameResult({
          first: landing(requestOf({ zone })),
          second: landing(requestOf({ zone: twinZone })),
        });
      if (!isSame) {
        continue;
      }
      merged.add(paneZoneKeyOf({ zone }));
      merged.add(paneZoneKeyOf({ zone: twinZone }));
      seams.push({
        zone,
        hit: pair.hit,
        twin: { anchorId: pair.second.id, side: pair.secondSide },
      });
      if (!seamMarks.some((mark) => mark.id === paneZoneKeyOf({ zone }))) {
        seamMarks.push({
          id: paneZoneKeyOf({ zone }),
          zone,
          bar: pair.bar,
          isSeam: true,
        });
      }
    }
  }
  const cellMarks = cells.flatMap((cell): ReadonlyArray<PaneMark> => {
    const edges = PANE_SIDES.flatMap((side): ReadonlyArray<PaneMark> => {
      const zone = edgeZoneOf({ cell, side });
      const key = paneZoneKeyOf({ zone });
      return merged.has(key) || !isAllowed({ zone })
        ? []
        : [{ id: key, zone, bar: dropEdgeBarOf({ bounds: cell.rect, side }), isSeam: false }];
    });
    const centre: PaneZone = { kind: 'swap', targetId: cell.id, rect: cell.rect };
    return isAllowed({ zone: centre })
      ? [...edges, { id: paneZoneKeyOf({ zone: centre }), zone: centre, bar: null, isSeam: false }]
      : edges;
  });
  return { marks: [...cellMarks, ...seamMarks], seams };
};
