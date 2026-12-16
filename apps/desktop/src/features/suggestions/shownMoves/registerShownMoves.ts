import type { SessionId } from '@goodboy/types';
import type { ShownMove } from './shownMove';
import { SHOWN_MOVES } from './shownMoveMap';

type Params = {
  readonly sessionId: SessionId;
  readonly read: () => ReadonlyArray<ShownMove>;
};

export const registerShownMoves = ({ sessionId, read }: Params): (() => void) => {
  SHOWN_MOVES.set(sessionId, read);
  return () => {
    if (SHOWN_MOVES.get(sessionId) === read) {
      SHOWN_MOVES.delete(sessionId);
    }
  };
};
