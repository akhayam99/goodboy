import type { SessionId } from '@goodboy/types';
import type { PinDragView } from './pinDragStore';

type Params = {
  readonly pinnedIds: ReadonlyArray<SessionId>;
  readonly view: Pick<PinDragView, 'sessionId' | 'hover'> | null;
};

export const pinPreviewOf = ({ pinnedIds, view }: Params): ReadonlyArray<SessionId> => {
  if (view === null || view.hover === null) {
    return pinnedIds;
  }
  const { hover, sessionId } = view;
  const rest = pinnedIds.filter((id) => id !== sessionId);
  if (hover.kind === 'unpin') {
    return rest;
  }
  const found = rest.findIndex((id) => id === hover.beforeId);
  const index = found === -1 ? rest.length : found;
  return [...rest.slice(0, index), sessionId, ...rest.slice(index)];
};
