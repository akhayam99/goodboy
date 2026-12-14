import type { SessionId } from '@goodboy/types';
import { figmaReadRequests } from './figmaReadRequests';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly sessionId: SessionId;
};

export const clearFigmaRead = ({ set, get }: SliceDeps) => {
  return ({ sessionId }: Params): void => {
    figmaReadRequests.latest.cancel({ key: sessionId });
    figmaReadRequests.inflight.delete(sessionId);
    if (get().figmaReads[sessionId] === undefined) {
      return;
    }
    set((state) => {
      const { [sessionId]: _dropped, ...rest } = state.figmaReads;
      return { figmaReads: rest };
    });
  };
};
