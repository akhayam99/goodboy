import { saveVoiceTurn } from '@goodboy/db/voice-turns';
import { tauriDatabase } from '../../../shared/lib/db';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import type { VoiceTurnEntry } from './state';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly entry: VoiceTurnEntry;
};

const KEPT = 1000;

const writeCounts = new Map<string, number>();

export const writeTurn = async ({ set, get, entry }: Params): Promise<boolean> => {
  const { steps, ...rest } = entry;
  const write = (writeCounts.get(entry.id) ?? 0) + 1;
  writeCounts.set(entry.id, write);
  try {
    await saveVoiceTurn({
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
  if (writeCounts.get(entry.id) !== write) {
    return true;
  }
  writeCounts.delete(entry.id);
  set((state) => {
    const isKnown = state.voiceTurns[entry.id] !== undefined;
    const ids = isKnown ? state.voiceTurnIds : [entry.id, ...state.voiceTurnIds];
    const kept = ids.slice(0, KEPT);
    const voiceTurns = { ...state.voiceTurns, [entry.id]: entry };
    for (const id of ids.slice(KEPT)) {
      delete voiceTurns[id];
    }
    return { voiceTurns, voiceTurnIds: kept };
  });
  return true;
};
