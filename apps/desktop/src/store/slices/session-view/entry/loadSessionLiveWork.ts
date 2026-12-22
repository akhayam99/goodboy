import type { SessionId } from '@goodboy/types';
import { readLiveWork } from '../../../../features/live-state/readLiveWork';
import { createLatestOnly } from '../../../runtime/state-writes/latestOnly';
import type { SetFn } from '../types';

const latest = createLatestOnly();

type Params = {
  readonly sessionId: SessionId;
};

type FactoryParams = {
  readonly set: SetFn;
};

export const loadSessionLiveWork = ({ set }: FactoryParams) => {
  return async ({ sessionId }: Params): Promise<void> => {
    const claim = latest.claim({ key: sessionId });
    const rows = await readLiveWork({ sessionId });
    if (!claim.isCurrent()) {
      return;
    }
    set((state) => ({ sessionLiveWork: { ...state.sessionLiveWork, [sessionId]: rows } }));
  };
};
