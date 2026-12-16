import { DROP_FEW_TARGETS, dropQuietIdsOf, type DropQuietItem } from '../dropRoom/dropQuietIdsOf';
import type { PaneMark } from './paneMarksOf';
import type { PaneCellBox, PaneZone } from './paneZoneAt';
import { paneZoneKeyOf } from './paneZoneKeyOf';

type Params = {
  readonly marks: ReadonlyArray<PaneMark>;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly x: number;
  readonly y: number;
  readonly zone: PaneZone | null;
  readonly isAll: boolean;
};

export const paneNearMarksOf = ({
  marks,
  cells,
  x,
  y,
  zone,
  isAll,
}: Params): ReadonlyArray<PaneMark> => {
  const drawn = marks.filter((mark) => mark.bar !== null);
  if (isAll || drawn.length <= DROP_FEW_TARGETS) {
    return drawn;
  }
  const under = cells.find(
    (cell) =>
      x >= cell.rect.x &&
      x <= cell.rect.x + cell.rect.width &&
      y >= cell.rect.y &&
      y <= cell.rect.y + cell.rect.height,
  );
  const armedKey = paneZoneKeyOf({ zone });
  const items = drawn.flatMap((mark): ReadonlyArray<DropQuietItem> => {
    if (mark.bar === null) {
      return [];
    }
    if (mark.isSeam) {
      return [{ id: mark.id, ownerId: null, rect: mark.bar }];
    }
    if (mark.zone.kind === 'edge' && mark.zone.anchorId === under?.id) {
      return [{ id: mark.id, ownerId: mark.zone.anchorId, rect: mark.bar }];
    }
    return [];
  });
  const quiet = dropQuietIdsOf({
    items,
    pointer: { x, y },
    ownerId: under?.id ?? null,
    hoverId: armedKey,
    total: drawn.length,
  });
  return drawn.filter((mark) => mark.id === armedKey || quiet.has(mark.id));
};
