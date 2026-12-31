import type { ProviderRunId, WorkspaceId } from '@goodboy/types';
import { LATE_START_MAX_MS, RESET_GRACE_MS } from './constants';
import { noticeLimitStop } from './noticeLimitStop';
import { noticeLimitStopsElsewhere } from './noticeLimitStopsElsewhere';
import { releaseDeadLimitStops } from './releaseDeadLimitStops';
import { refreshLimitStops, type LimitStopRow } from './refreshLimitStops';
import { setLimitStopScheduled } from './setLimitStopScheduled';
import { startLimitStop } from './startLimitStop';
import type { LimitStopsDeps } from './types';

type SweepParams = LimitStopsDeps & {
  readonly workspaceId: WorkspaceId;
};

type EntryParams = SweepParams & {
  readonly entry: LimitStopRow;
};

const startOrOffer = async ({ set, get, workspaceId, entry }: EntryParams): Promise<void> => {
  const { row, stop } = entry;
  const nowMs = Date.now();
  if (row.state !== 'scheduled' || row.isAgentRunning || nowMs < row.resetAtMs + RESET_GRACE_MS) {
    return;
  }
  const isTooLate = nowMs - Math.max(row.resetAtMs, row.updatedAtMs) > LATE_START_MAX_MS;
  if (isTooLate) {
    const hasMoved = await setLimitStopScheduled({ set, get, runId: row.id, isScheduled: false });
    if (hasMoved) {
      await noticeLimitStop({
        get,
        workspaceId,
        stop,
        title: 'Missed the usage limit reset',
        ending: 'could not start within a day of the reset. Continue it from the session.',
      });
    }
    return;
  }
  await startLimitStop({ set, get, stop });
};

const sweep = async ({ set, get, workspaceId }: SweepParams): Promise<boolean> => {
  await releaseDeadLimitStops();
  const refreshed = await refreshLimitStops({ set, get, workspaceId });
  if (refreshed === null) {
    return true;
  }
  for (const entry of refreshed.entries) {
    if (get().limitStopsWorkspaceId !== workspaceId) {
      return true;
    }
    await startOrOffer({ set, get, workspaceId, entry }).catch((error: unknown) =>
      console.warn('a due continue could not be started, the next check tries again', error),
    );
  }
  return refreshed.isStartingElsewhere;
};

export const startDueLimitStops = ({ set, get }: LimitStopsDeps) => {
  let running: Promise<void> | null = null;
  let isAskedAgain = false;
  const noticedElsewhere = new Set<ProviderRunId>();
  const sweepUntilQuiet = async (): Promise<void> => {
    do {
      isAskedAgain = false;
      const { limitStopsWorkspaceId: workspaceId, providerProbeSeq } = get();
      if (workspaceId === null || providerProbeSeq === 0) {
        return;
      }
      const isDueHere = await sweep({ set, get, workspaceId }).catch((error: unknown) => {
        console.warn('reading the due continues failed, the next check tries again', error);
        return true;
      });
      const isDueElsewhere = await noticeLimitStopsElsewhere({
        get,
        workspaceId,
        noticed: noticedElsewhere,
      }).catch((error: unknown) => {
        console.warn('reading the due continues of other workspaces failed', error);
        return true;
      });
      const isLimitReadDue = isDueHere || isDueElsewhere;
      if (get().limitStopsWorkspaceId === workspaceId && get().isLimitReadDue !== isLimitReadDue) {
        set({ isLimitReadDue });
      }
    } while (isAskedAgain);
  };
  const check = (): Promise<void> => {
    if (running !== null) {
      isAskedAgain = true;
      return running;
    }
    running = sweepUntilQuiet()
      .finally(() => {
        running = null;
      })
      .then(() => (isAskedAgain ? check() : undefined));
    return running;
  };
  return check;
};
