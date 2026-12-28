import type { PinDragView } from './pinDragStore';
import type { PinDropTarget } from './pinDropTarget';
import type { PinGeometry } from './pinGeometryOf';
import { pinTargetsOf } from './pinTargetsOf';

type Params = {
  readonly view: Pick<PinDragView, 'title' | 'isPinned' | 'homeBeforeId'>;
  readonly geometry: PinGeometry;
  readonly middle: number;
};

export type PinTargetAt = {
  readonly hover: PinDropTarget | null;
  readonly isOffPlace: boolean;
};

export const pinTargetAt = ({ view, geometry, middle }: Params): PinTargetAt => {
  const { otherIds, pinnedTop, pinnedBottom, listTop, pitch, rowHeight, sessionsBottom } = geometry;
  if (middle < pinnedTop || middle > sessionsBottom) {
    return { hover: null, isOffPlace: true };
  }
  const targets = pinTargetsOf({ ...view, otherIds });
  if (middle > pinnedBottom) {
    return { hover: targets.find(({ kind }) => kind === 'unpin') ?? null, isOffPlace: false };
  }
  const step = Math.round((middle - rowHeight / 2 - listTop) / pitch);
  const beforeId = otherIds[Math.max(0, Math.min(otherIds.length, step))] ?? null;
  const place = targets.find((target) => target.kind === 'place' && target.beforeId === beforeId);
  return { hover: place ?? null, isOffPlace: false };
};
