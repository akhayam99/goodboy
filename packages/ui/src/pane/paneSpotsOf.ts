import { dropSlotRectOf } from '../dropRoom/dropSlotRectOf';
import type { PaneDropRequest, PaneJudgement } from './paneDropTarget';
import { paneHalfOf } from './paneHalfOf';
import type { PaneRect, PaneSide } from './paneTree';
import { PANE_SIDES, type PaneCellBox } from './paneZoneAt';

export type PaneSpot = {
  readonly anchorId: string;
  readonly side: PaneSide | null;
  readonly rect: PaneRect;
};

type Params = {
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly id: string;
  readonly judge: (params: PaneDropRequest) => PaneJudgement;
};

export const paneSpotsOf = ({ cells, id, judge }: Params): ReadonlyArray<PaneSpot> =>
  cells.flatMap((cell) => {
    const edges = PANE_SIDES.flatMap((side) =>
      judge({
        id,
        zone: {
          kind: 'edge',
          anchorId: cell.id,
          side,
          rect: paneHalfOf({ rect: cell.rect, side }),
        },
      }).isAllowed
        ? [{ anchorId: cell.id, side, rect: dropSlotRectOf({ bounds: cell.rect, side }) }]
        : [],
    );
    const swap = judge({ id, zone: { kind: 'swap', targetId: cell.id, rect: cell.rect } }).isAllowed
      ? [{ anchorId: cell.id, side: null, rect: dropSlotRectOf({ bounds: cell.rect, side: null }) }]
      : [];
    return [...edges, ...swap];
  });
