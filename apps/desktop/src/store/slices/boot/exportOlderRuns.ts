import {
  dropExportedOlderRuns,
  exportOlderRunsOfSession,
  listSessionsWithOlderRuns,
} from '@goodboy/db/older-runs-export';
import { brandId, type SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { GetFn } from './types';

const EXPORT_OLDER_RUNS_COALESCE_KEY = 'boot:export-older-runs';

type Params = {
  readonly get: GetFn;
};

export const exportOlderRuns = async ({ get }: Params): Promise<void> => {
  const failures: Array<unknown> = [];
  const now = Date.now();
  const sessionIds = await listSessionsWithOlderRuns({ db: tauriDatabase, now }).catch(
    (error: unknown) => {
      failures.push(error);
      return [];
    },
  );
  for (const sessionId of sessionIds) {
    const isExported = await exportOlderRunsOfSession({ db: tauriDatabase, sessionId, now }).then(
      () => true,
      (error: unknown) => {
        failures.push(error);
        return false;
      },
    );
    const id = brandId<SessionId>({ value: sessionId });
    if (isExported && get().sessionArtifacts[id] !== undefined) {
      await get().loadSessionArtifacts(id);
    }
  }
  await dropExportedOlderRuns({ db: tauriDatabase }).catch((error: unknown) => {
    failures.push(error);
  });
  const [firstFailure] = failures;
  if (failures.length === 0) {
    return;
  }
  await get().reportError({
    recovery: CHECK_STATE,
    severity: 'warning',
    title: "Couldn't save older runs as notes",
    error: firstFailure,
    coalesceKey: EXPORT_OLDER_RUNS_COALESCE_KEY,
  });
};
