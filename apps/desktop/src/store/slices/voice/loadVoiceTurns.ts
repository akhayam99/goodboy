import { listVoiceTurns, stopRunningVoiceTurns } from '@goodboy/db/voice-turns';
import { historyOutcomeOf } from '../../../features/voice/historyOutcomeOf';
import { turnsStateOf } from '../../../features/voice/turnsStateOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { READ_FAILED } from '../notifications/errorRecovery';
import type { VoiceTurnEntry } from './state';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const loadVoiceTurns =
  ({ set, get }: Deps) =>
  async (): Promise<boolean> => {
    try {
      const livePlanId = get().voicePlan?.id ?? null;
      if (livePlanId === null) {
        await stopRunningVoiceTurns({ db: tauriDatabase });
      }
      const records = await listVoiceTurns({ db: tauriDatabase, workspaceId: null });
      set((state) => {
        const entries: ReadonlyArray<VoiceTurnEntry> = records.map(
          (record) =>
            state.voiceTurns[record.id] ?? {
              ...record,
              outcome: historyOutcomeOf({ status: record.status, steps: record.steps }),
              steps: record.steps.map((step) => ({ ...step, undoId: null })),
            },
        );
        return turnsStateOf({ entries });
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
