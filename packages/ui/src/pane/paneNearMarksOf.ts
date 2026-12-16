import type { PaneMark } from './paneMarksOf';
import type { PaneRect } from './paneTree';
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

type DistanceParams = {
  readonly rect: PaneRect;
  readonly x: number;
  readonly y: number;
};

const NEAR_PX = 160;
const MAX_NEAR = 4;
const FEW_TARGETS = 3;

const distanceOf = ({ rect, x, y }: DistanceParams): number =>
  Math.hypot(
    Math.max(rect.x - x, 0, x - (rect.x + rect.width)),
    Math.max(rect.y - y, 0, y - (rect.y + rect.height)),
  );

export const paneNearMarksOf = ({
  marks,
  cells,
  x,
  y,
  zone,
  isAll,
}: Params): ReadonlyArray<PaneMark> => {
  const drawn = marks.filter((mark) => mark.bar !== null);
  if (isAll || drawn.length <= FEW_TARGETS) {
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
  const scored = drawn.flatMap((mark) => {
    if (mark.bar === null) {
      return [];
    }
    const distance = distanceOf({ rect: mark.bar, x, y });
    const isOwn =
      !mark.isSeam &&
      under !== undefined &&
      mark.zone.kind === 'edge' &&
      mark.zone.anchorId === under.id;
    return mark.id === armedKey || isOwn || (mark.isSeam && distance <= NEAR_PX)
      ? [{ mark, distance, isArmed: mark.id === armedKey }]
      : [];
  });
  const armed = scored.filter((entry) => entry.isArmed);
  const others = scored
    .filter((entry) => !entry.isArmed)
    .sort((first, second) => first.distance - second.distance)
    .slice(0, Math.max(0, MAX_NEAR - armed.length));
  return [...armed, ...others].map((entry) => entry.mark);
};
