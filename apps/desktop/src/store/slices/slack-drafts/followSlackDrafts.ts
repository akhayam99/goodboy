import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly sessionId: SessionId;
};

export const followSlackDrafts = ({ set, get }: SliceDeps) => {
  return async ({ sessionId }: Params): Promise<void> => {
    if (get().sessionSlackDrafts[sessionId] !== undefined) {
      await get().loadSessionSlackDrafts(sessionId);
    }
    set((state) => ({ slackDraftsRevision: state.slackDraftsRevision + 1 }));
  };
};
