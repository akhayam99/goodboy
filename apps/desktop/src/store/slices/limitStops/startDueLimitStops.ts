import { releaseStaleLimitContinuations } from '@goodboy/db';
import type { ProviderRunId, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { readLaunchId } from '../../../shared/lib/readLaunchId';
import { LATE_START_MAX_MS, RESET_GRACE_MS } from './constants';
import { isContinueOnResetOn } from './isContinueOnResetOn';
import { limitStopOf } from './limitStopOf';
import { noticeLimitStop } from './noticeLimitStop';
import { noticeLimitStopsElsewhere } from './noticeLimitStopsElsewhere';
import { refreshLimitStops, type LimitStopRow } from './refreshLimitStops';
import { setLimitStopScheduled } from './setLimitStopScheduled';
import { startLimitStop } from './startLimitStop';
import type { LimitStopsDeps } from './types';

type SweepParams = LimitStopsDeps & {
  readonly workspaceId: WorkspaceId;
};

type EntryParams = LimitStopsDeps & {
  readonly entry: LimitStopRow;
};

const startOrOffer = async ({ set, get, entry }: EntryParams): Promise<void> => {
  const { row, stop } = entry;
  const nowMs = Date.now();
  const isAutomatic = row.state === 'scheduled' && row.automaticStarts > 0;
  if (isAutomatic && !(await isContinueOnResetOn())) {
    await setLimitStopScheduled({ set, get, runId: row.id, isScheduled: false });
    return;
  }
  if (row.state !== 'scheduled' || row.isAgentRunning || nowMs < row.resetAtMs + RESET_GRACE_MS) {
    return;
  }
  const isTooLate = nowMs - Math.max(row.resetAtMs, row.updatedAtMs) > LATE_START_MAX_MS;
  if (isTooLate) {
    const hasMoved = await setLimitStopScheduled({ set, get, runId: row.id, isScheduled: false });
    if (hasMoved) {
      await noticeLimitStop({
        get,
        stop,
        title: 'Missed the usage limit reset',
        ending: 'could not start within a day of the reset. Continue it from the session.',
      });
    }
    return;
  }
  const stopToSend = isAutomatic ? limitStopOf({ row }) : stop;
  if (stopToSend === null) {
    return;
  }
  await startLimitStop({ set, get, stop: stopToSend, automaticCount: row.automaticStarts });
};

const sweep = async ({ set, get, workspaceId }: SweepParams): Promise<void> => {
  await releaseStaleLimitContinuations({
    db: tauriDatabase,
    launchId: await readLaunchId(),
    nowMs: Date.now(),
  });
  const entries = await refreshLimitStops({ set, get, workspaceId });
  for (const entry of entries ?? []) {
    if (get().limitStopsWorkspaceId !== workspaceId) {
      return;
    }
    await startOrOffer({ set, get, entry }).catch((error: unknown) =>
      console.warn('a due continue could not be started, the next check tries again', error),
    );
  }
};

export const startDueLimitStops = ({ set, get }: LimitStopsDeps) => {
  let running: Promise<void> | null = null;
  let isAskedAgain = false;
  const noticedElsewhere = new Set<ProviderRunId>();
  const sweepUntilQuiet = async (): Promise<void> => {
    do {
      isAskedAgain = false;
      const { limitStopsWorkspaceId: workspaceId, authResults } = get();
      if (workspaceId === null || authResults === null) {
        return;
      }
      await sweep({ set, get, workspaceId }).catch((error: unknown) =>
        console.warn('reading the due continues failed, the next check tries again', error),
      );
      await noticeLimitStopsElsewhere({ get, workspaceId, noticed: noticedElsewhere }).catch(
        (error: unknown) =>
          console.warn('reading the due continues of other workspaces failed', error),
      );
    } while (isAskedAgain);
  };
  return (): Promise<void> => {
    if (running !== null) {
      isAskedAgain = true;
      return running;
    }
    running = sweepUntilQuiet().finally(() => {
      running = null;
    });
    return running;
  };
};
