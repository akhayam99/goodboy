import type { SessionId } from '@goodboy/types';
import type { PinDropTarget } from './pinDropTarget';

type Params = {
  readonly title: string;
  readonly isPinned: boolean;
  readonly homeBeforeId: SessionId | null;
  readonly otherIds: ReadonlyArray<SessionId>;
};

export const pinTargetsOf = ({
  title,
  isPinned,
  homeBeforeId,
  otherIds,
}: Params): ReadonlyArray<PinDropTarget> => {
  const places = [...otherIds, null].map((beforeId): PinDropTarget => ({
    kind: 'place',
    id: `place:${beforeId ?? 'end'}`,
    beforeId,
    words: isPinned ? `Move ${title} here` : `Pin ${title} here`,
  }));
  if (!isPinned) {
    return places;
  }
  return [
    ...places.filter((target) => target.kind === 'place' && target.beforeId !== homeBeforeId),
    { kind: 'unpin', id: 'unpin', words: `Unpin ${title}` },
  ];
};
