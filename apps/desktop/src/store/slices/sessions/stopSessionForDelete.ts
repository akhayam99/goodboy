import type { SessionId } from '@goodboy/types';
import { listAutoTreesOfSession } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { stopWork } from '../../runtime/live-work/stopWork';
import { stopTreeForDelete } from '../agents/stopTreeForDelete';
import { stopStoredRuns } from './stopStoredRuns';
import type { GetFn } from './types';

const STILL_RUNNING_MESSAGE =
  "An agent didn't stop, so the session stays where it was. Try Delete again.";

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const stopSessionForDelete = async ({ get, sessionId }: Params): Promise<void> => {
  const trees = await listAutoTreesOfSession({ db: tauriDatabase, sessionId });
  for (const tree of trees) {
    await stopTreeForDelete({ tree, subject: 'session' });
  }
  const { stillRunning } = await stopWork({
    getState: get,
    scope: { kind: 'session', sessionId },
    reason: 'leave',
  });
  if (stillRunning > 0) {
    throw new Error(STILL_RUNNING_MESSAGE);
  }
  if (!(await stopStoredRuns({ sessionId }))) {
    throw new Error(STILL_RUNNING_MESSAGE);
  }
};
