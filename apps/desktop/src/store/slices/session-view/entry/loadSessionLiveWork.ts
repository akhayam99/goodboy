import type { SessionId } from '@goodboy/types';
import { readLiveWork, type LiveWorkRow } from '../../../../features/live-state/readLiveWork';
import { createLatestOnly } from '../../../runtime/state-writes/latestOnly';
import type { SetFn } from '../types';

const latest = createLatestOnly();

type Params = {
  readonly sessionId: SessionId;
};

type SameParams = {
  readonly before: ReadonlyArray<LiveWorkRow> | undefined;
  readonly rows: ReadonlyArray<LiveWorkRow>;
};

const isSameWork = ({ before, rows }: SameParams): boolean =>
  before !== undefined && JSON.stringify(before) === JSON.stringify(rows);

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
    set((state) => {
      if (isSameWork({ before: state.sessionLiveWork[sessionId], rows })) {
        return state;
      }
      return { sessionLiveWork: { ...state.sessionLiveWork, [sessionId]: rows } };
    });
  };
};
