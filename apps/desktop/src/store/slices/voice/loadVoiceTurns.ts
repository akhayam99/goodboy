import type { VoiceTurnRecord } from '@goodboy/types';
import { listVoiceTurns, stopRunningVoiceTurns } from '@goodboy/db/voice-turns';
import { historyOutcomeOf } from '../../../features/voice/historyOutcomeOf';
import { orphanedBefore } from '../../../features/voice/orphanedBefore';
import { turnsStateOf } from '../../../features/voice/turnsStateOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { READ_FAILED } from '../notifications/errorRecovery';
import type { VoiceTurnEntry } from './state';
import type { GetFn, LoadVoiceTurnsParams, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type RecordParams = {
  readonly record: VoiceTurnRecord;
};

type NewestParams = {
  readonly left: VoiceTurnEntry;
  readonly right: VoiceTurnEntry;
};

const entryOfRecord = ({ record }: RecordParams): VoiceTurnEntry => ({
  ...record,
  outcome:
    record.status === 'stopped'
      ? historyOutcomeOf({ status: record.status, steps: record.steps })
      : record.outcome,
  steps: record.steps.map((step) => ({ ...step, undoId: null })),
});

const newestFirst = ({ left, right }: NewestParams): number => {
  const byTime = right.createdAt.localeCompare(left.createdAt);
  return byTime === 0 ? right.id.localeCompare(left.id) : byTime;
};

export const loadVoiceTurns =
  ({ set, get }: Deps) =>
  async ({ workspaceId }: LoadVoiceTurnsParams): Promise<boolean> => {
    try {
      const before = await orphanedBefore();
      if (before !== null) {
        await stopRunningVoiceTurns({ db: tauriDatabase, before });
      }
      const unowned = await listVoiceTurns({ db: tauriDatabase, workspaceId: null });
      const own =
        workspaceId === null ? [] : await listVoiceTurns({ db: tauriDatabase, workspaceId });
      set((state) => {
        const read = [...own, ...unowned].filter((record) => {
          const known = state.voiceTurns[record.id];
          return known === undefined || (known.status === 'running' && record.status !== 'running');
        });
        const voiceTurns = {
          ...state.voiceTurns,
          ...Object.fromEntries(read.map((record) => [record.id, entryOfRecord({ record })])),
        };
        return turnsStateOf({
          entries: Object.values(voiceTurns).sort((left, right) => newestFirst({ left, right })),
        });
      });
      return true;
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't read the voice history",
        error,
        recovery: READ_FAILED,
        coalesceKey: 'voice-history-read',
      });
      return false;
    }
  };
