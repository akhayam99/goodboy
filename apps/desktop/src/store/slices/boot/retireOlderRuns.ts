import { retireOpenWorkflowRuns } from '@goodboy/db/retire-open-workflow-runs';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { GetFn } from './types';

const RETIRE_OLDER_RUNS_COALESCE_KEY = 'boot:retire-older-runs';

type Params = {
  readonly get: GetFn;
};

export const retireOlderRuns = async ({ get }: Params): Promise<void> => {
  await retireOpenWorkflowRuns({ db: tauriDatabase, now: Date.now() }).catch((error: unknown) =>
    get().reportError({
      recovery: CHECK_STATE,
      severity: 'warning',
      title: "Couldn't close older runs",
      error,
      coalesceKey: RETIRE_OLDER_RUNS_COALESCE_KEY,
    }),
  );
};
