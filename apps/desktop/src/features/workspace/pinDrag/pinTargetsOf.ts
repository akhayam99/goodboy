import type { PaneRect } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { PinGeometry, PinRow } from './pinGeometryOf';
import type { PinDropTarget, PinPlaceTarget } from './pinDropTarget';

type Params = {
  readonly sessionId: SessionId;
  readonly title: string;
  readonly isPinned: boolean;
  readonly geometry: PinGeometry;
};

type SlotParams = {
  readonly slot: number;
  readonly rows: ReadonlyArray<PinRow>;
  readonly pinned: PaneRect;
  readonly title: string;
  readonly isPinned: boolean;
};

const LINE_HEIGHT_PX = 2;
const LINE_INSET_PX = 8;
const EMPTY_FOOT_PX = 6;

type MiddleParams = {
  readonly rect: PaneRect;
};

const middleOf = ({ rect }: MiddleParams): number => rect.y + rect.height / 2;

const lineYOf = ({ slot, rows, pinned }: Pick<SlotParams, 'slot' | 'rows' | 'pinned'>): number => {
  const above = rows[slot - 1];
  const below = rows[slot];
  if (above !== undefined && below !== undefined) {
    return (above.rect.y + above.rect.height + below.rect.y) / 2;
  }
  if (below !== undefined) {
    return below.rect.y - 1;
  }
  if (above !== undefined) {
    return above.rect.y + above.rect.height + 1;
  }
  return pinned.y + pinned.height - EMPTY_FOOT_PX;
};

const pinSlotOf = ({ slot, rows, pinned, title, isPinned }: SlotParams): PinPlaceTarget | null => {
  const y = lineYOf({ slot, rows, pinned });
  if (y < pinned.y || y > pinned.y + pinned.height) {
    return null;
  }
  const above = rows[slot - 1];
  const below = rows[slot];
  const top = above === undefined ? pinned.y : middleOf({ rect: above.rect });
  const bottom = below === undefined ? pinned.y + pinned.height : middleOf({ rect: below.rect });
  const reference = below ?? above;
  const x = (reference?.rect.x ?? pinned.x) + LINE_INSET_PX;
  const width = Math.max(0, (reference?.rect.width ?? pinned.width) - LINE_INSET_PX * 2);
  return {
    kind: 'place',
    id: `place:${below?.id ?? 'end'}`,
    beforeId: below?.id ?? null,
    line: { x, y: y - LINE_HEIGHT_PX / 2, width, height: LINE_HEIGHT_PX },
    hit: { x: pinned.x, y: top, width: pinned.width, height: Math.max(0, bottom - top) },
    words: isPinned ? `Move ${title} here` : `Pin ${title} here`,
  };
};

export const pinTargetsOf = ({
  sessionId,
  title,
  isPinned,
  geometry,
}: Params): ReadonlyArray<PinDropTarget> => {
  const { pinned, rows, sessions } = geometry;
  const own = rows.findIndex((row) => row.id === sessionId);
  const places =
    pinned === null
      ? []
      : Array.from({ length: rows.length + 1 }, (_, slot) => slot).flatMap(
          (slot): ReadonlyArray<PinDropTarget> => {
            if (isPinned && (slot === own || slot === own + 1)) {
              return [];
            }
            const target = pinSlotOf({ slot, rows, pinned, title, isPinned });
            return target === null ? [] : [target];
          },
        );
  const unpin: ReadonlyArray<PinDropTarget> =
    isPinned && sessions !== null
      ? [
          {
            kind: 'unpin',
            id: 'unpin',
            landing: sessions,
            hit: sessions,
            words: `Unpin ${title}`,
          },
        ]
      : [];
  return [...places, ...unpin];
};
