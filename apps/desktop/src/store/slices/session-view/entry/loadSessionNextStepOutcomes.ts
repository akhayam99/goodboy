import { brandId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { listNudgeEvents } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';
import {
  dismissedFingerprintsFromEvents,
  toNextStepOutcomes,
} from '../../../../features/suggestions/nextStepOutcomes';
import { createLatestOnly } from '../../../runtime/state-writes/latestOnly';
import type { SetFn } from '../types';

const EPOCH = brandId<IsoDateTime>({ value: new Date(0).toISOString() });

const latest = createLatestOnly();

type Params = {
  readonly sessionId: SessionId;
};

type FactoryParams = {
  readonly set: SetFn;
};

export const loadSessionNextStepOutcomes = ({ set }: FactoryParams) => {
  return async ({ sessionId }: Params): Promise<void> => {
    const claim = latest.claim({ key: sessionId });
    const events = await listNudgeEvents({ db: tauriDatabase, sessionId, sinceTs: EPOCH });
    if (!claim.isCurrent()) {
      return;
    }
    set((state) => ({
      sessionNextStepOutcomes: {
        ...state.sessionNextStepOutcomes,
        [sessionId]: toNextStepOutcomes({ events }),
      },
      sessionDismissedNextSteps: {
        ...state.sessionDismissedNextSteps,
        [sessionId]: dismissedFingerprintsFromEvents({ events }),
      },
    }));
  };
};
