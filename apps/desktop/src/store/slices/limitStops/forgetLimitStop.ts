import { deleteLimitContinuation } from '@goodboy/db';
import type { ProviderRunId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { keepLimitStops } from './keepLimitStops';
import { limitStopReads } from './limitStopReads';
import { ownStarts } from './ownStarts';
import type { LimitStopsDeps } from './types';

type Params = Pick<LimitStopsDeps, 'set'> & {
  readonly runId: ProviderRunId;
};

export const forgetLimitStop = async ({ set, runId }: Params): Promise<void> => {
  limitStopReads.claim();
  try {
    await deleteLimitContinuation({ db: tauriDatabase, id: runId });
  } catch (error) {
    console.warn('forgetting a continue that started failed', error);
  } finally {
    ownStarts.close({ runId });
  }
  limitStopReads.claim();
  set((state) => ({
    limitStops: keepLimitStops({ stops: state.limitStops, withoutRunId: runId }),
  }));
};
