import type { LedgerKind } from '@goodboy/core/monitoring';
import { sampledBirthIdOf } from './sampledBirthIdOf';
import { STOP_WAIT_MS, withPendingStop, withoutPendingStop } from './pendingStops';
import { armStopTimer, clearStopTimer } from './stopTimers';
import type { SliceDeps } from '../../slice-types';
import type { GetFn, PendingStopParams, ScheduleStopParams, SetFn } from './types';

const AGENT_KINDS: ReadonlyArray<LedgerKind> = ['turn', 'chat', 'planner', 'summary'];

type RunParams = {
  readonly get: GetFn;
  readonly set: SetFn;
  readonly pid: number;
  readonly birthId: string | null;
  readonly spawnId: string | null;
  readonly name: string;
};

const runStop = async ({ get, set, pid, birthId, spawnId, name }: RunParams): Promise<void> => {
  if (spawnId === null) {
    const result = await get().stopProcess({ pid, isForced: false, birthId });
    if (result?.outcome === 'stopped') {
      set({ monitorLastStop: { name, at: Date.now() } });
    }
    return;
  }
  await get().stopGoodboyRow({ spawnId, birthId });
  const isGone = !(get().monitorSnapshot?.processes ?? []).some((process) => process.pid === pid);
  if (isGone) {
    set({ monitorLastStop: { name, at: Date.now() } });
  }
};

export const scheduleStop = ({ set, get }: SliceDeps) => {
  const fire = async ({ pid }: PendingStopParams): Promise<void> => {
    const pending = get().monitorPendingStops[pid];
    clearStopTimer({ pid });
    if (pending === undefined) {
      return;
    }
    set(withoutPendingStop({ pid }));
    await runStop({
      get,
      set,
      pid,
      birthId: pending.birthId,
      spawnId: pending.spawnId,
      name: pending.name,
    });
  };

  return {
    scheduleStop: async ({ pid, spawnId, name }: ScheduleStopParams): Promise<void> => {
      if (get().monitorPendingStops[pid] !== undefined) {
        return;
      }
      const birthId = sampledBirthIdOf({ snapshot: get().monitorSnapshot, pid });
      const entry =
        spawnId === null ? undefined : get().monitorLedger.find((row) => row.spawnId === spawnId);
      if (entry !== undefined && AGENT_KINDS.includes(entry.kind)) {
        await runStop({ get, set, pid, birthId, spawnId, name });
        return;
      }
      const startedAt = Date.now();
      set(
        withPendingStop({
          stop: { pid, birthId, spawnId, name, startedAt, endsAt: startedAt + STOP_WAIT_MS },
        }),
      );
      armStopTimer({ pid, delayMs: STOP_WAIT_MS, fire: () => void fire({ pid }) });
    },
    cancelStop: ({ pid }: PendingStopParams): void => {
      clearStopTimer({ pid });
      set(withoutPendingStop({ pid }));
    },
    stopNow: async ({ pid }: PendingStopParams): Promise<void> => fire({ pid }),
  };
};
