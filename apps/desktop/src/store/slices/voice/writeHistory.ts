import { saveVoiceHistory } from '@goodboy/db/voice-history';
import { tauriDatabase } from '../../../shared/lib/db';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import type { VoiceHistoryEntry } from './state';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly entry: VoiceHistoryEntry;
};

const KEPT = 200;

export const writeHistory = async ({ set, get, entry }: Params): Promise<boolean> => {
  const { steps, ...rest } = entry;
  try {
    await saveVoiceHistory({
      db: tauriDatabase,
      record: {
        ...rest,
        steps: steps.map((step) => ({
          index: step.index,
          commandId: step.commandId,
          text: step.text,
          status: step.status,
          reason: step.reason,
          touched: step.touched,
          inverse: step.inverse,
          ...(step.restoredText === undefined ? {} : { restoredText: step.restoredText }),
          ...(step.keptNoun === undefined ? {} : { keptNoun: step.keptNoun }),
        })),
      },
    });
  } catch (error: unknown) {
    void get().reportError({
      title: "Couldn't save the voice command",
      error,
      recovery: NOTHING_CHANGED,
      coalesceKey: 'voice-history',
    });
    return false;
  }
  set((state) => {
    const isKnown = state.voiceHistory.some((candidate) => candidate.id === entry.id);
    const voiceHistory = isKnown
      ? state.voiceHistory.map((candidate) => (candidate.id === entry.id ? entry : candidate))
      : [entry, ...state.voiceHistory].slice(0, KEPT);
    return { voiceHistory };
  });
  return true;
};
