import { deleteLimitContinuation, listLimitContinuations } from '@goodboy/db';
import type { ProviderRunId, StoredLimitContinuation, WorkspaceId } from '@goodboy/types';
import { isRunReadOnlyIn } from '../../../features/workflows/isRunReadOnlyIn';
import { tauriDatabase } from '../../../shared/lib/db';
import { limitStopOf } from './limitStopOf';
import { limitStopReads } from './limitStopReads';
import { ownStarts } from './ownStarts';
import type { LimitStop } from './state';
import type { LimitStopsDeps } from './types';

type Params = LimitStopsDeps & {
  readonly workspaceId: WorkspaceId;
};

type Stops = Readonly<Record<ProviderRunId, LimitStop>>;

type SameParams = {
  readonly shown: Stops;
  readonly next: Stops;
};

const isSameStops = ({ shown, next }: SameParams): boolean => {
  const stops = Object.values(next);
  return (
    stops.length === Object.keys(shown).length && stops.every((stop) => shown[stop.runId] === stop)
  );
};

type ShownParams = {
  readonly shown: LimitStop | undefined;
  readonly row: StoredLimitContinuation;
};

const shownOrRead = ({ shown, row }: ShownParams): LimitStop | null => {
  if (shown === undefined) {
    return limitStopOf({ row });
  }
  const isScheduled = row.state === 'scheduled';
  return shown.isScheduled === isScheduled ? shown : { ...shown, isScheduled };
};

export type LimitStopRow = {
  readonly row: StoredLimitContinuation;
  readonly stop: LimitStop;
};

export type RefreshedLimitStops = Readonly<{
  entries: ReadonlyArray<LimitStopRow>;
  isStartingElsewhere: boolean;
}>;

export const refreshLimitStops = async ({
  set,
  get,
  workspaceId,
}: Params): Promise<RefreshedLimitStops | null> => {
  const claimed = limitStopReads.claim();
  const rows = await listLimitContinuations({ db: tauriDatabase, workspaceId });
  if (!claimed.isCurrent() || get().limitStopsWorkspaceId !== workspaceId) {
    return null;
  }
  const read: LimitStopRow[] = [];
  const dropped: ProviderRunId[] = [];
  const next: Record<ProviderRunId, LimitStop> = {};
  for (const row of rows) {
    if (row.state === 'starting') {
      continue;
    }
    const isRunClosed = isRunReadOnlyIn({
      sessions: get().sessions,
      sessionId: row.sessionId,
      agent: get().sessionPhaseRuns[row.sessionId]?.find((agent) => agent.id === row.agentId),
    });
    const stop =
      row.isSuperseded || isRunClosed
        ? null
        : shownOrRead({ shown: get().limitStops[row.id], row });
    if (stop === null) {
      dropped.push(row.id);
      continue;
    }
    next[row.id] = stop;
    read.push({ row, stop });
  }
  set((state) => (isSameStops({ shown: state.limitStops, next }) ? {} : { limitStops: next }));
  for (const id of dropped) {
    await deleteLimitContinuation({ db: tauriDatabase, id });
  }
  return {
    entries: read,
    isStartingElsewhere: rows.some(
      (row) => row.state === 'starting' && !ownStarts.has({ runId: row.id }),
    ),
  };
};
