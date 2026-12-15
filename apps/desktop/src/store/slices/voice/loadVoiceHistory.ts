import { listVoiceHistory, stopRunningVoiceHistory } from '@goodboy/db/voice-history';
import { historyOutcomeOf } from '../../../features/voice/historyOutcomeOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { READ_FAILED } from '../notifications/errorRecovery';
import type { VoiceHistoryEntry } from './state';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const loadVoiceHistory =
  ({ set, get }: Deps) =>
  async (): Promise<boolean> => {
    try {
      const livePlanId = get().voicePlan?.id ?? null;
      if (livePlanId === null) {
        await stopRunningVoiceHistory({ db: tauriDatabase });
      }
      const records = await listVoiceHistory({ db: tauriDatabase });
      set((state) => {
        const live = new Map(state.voiceHistory.map((entry) => [entry.id, entry]));
        const voiceHistory: ReadonlyArray<VoiceHistoryEntry> = records.map(
          (record) =>
            live.get(record.id) ?? {
              ...record,
              outcome: historyOutcomeOf({ status: record.status, steps: record.steps }),
              steps: record.steps.map((step) => ({ ...step, undoId: null })),
            },
        );
        return { voiceHistory };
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
