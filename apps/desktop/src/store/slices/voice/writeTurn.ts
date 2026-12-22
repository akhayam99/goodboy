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

type Saved = {
  readonly write: number;
  readonly entry: VoiceTurnEntry;
};

type Track = {
  issued: number;
  shown: number;
  saved: Saved | null;
  readonly pending: Set<number>;
};

const tracks = new Map<string, Track>();

type SettleParams = Pick<Params, 'set'> & {
  readonly id: string;
  readonly track: Track;
  readonly write: number;
};

const showEntry = ({ set, entry }: Pick<Params, 'set' | 'entry'>): void =>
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

const settleWrite = ({ set, id, track, write }: SettleParams): void => {
  track.pending.delete(write);
  if (track.pending.size === 0) {
    tracks.delete(id);
  }
  const { saved } = track;
  if (saved === null || saved.write <= track.shown) {
    return;
  }
  if ([...track.pending].some((open) => open > saved.write)) {
    return;
  }
  track.shown = saved.write;
  showEntry({ set, entry: saved.entry });
};

export const writeTurn = async ({ set, get, entry }: Params): Promise<boolean> => {
  const { steps, ...rest } = entry;
  const track = tracks.get(entry.id) ?? {
    issued: 0,
    shown: 0,
    saved: null,
    pending: new Set<number>(),
  };
  tracks.set(entry.id, track);
  track.issued += 1;
  const write = track.issued;
  track.pending.add(write);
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
    settleWrite({ set, id: entry.id, track, write });
    return false;
  }
  if (track.saved === null || track.saved.write < write) {
    track.saved = { write, entry };
  }
  settleWrite({ set, id: entry.id, track, write });
  return true;
};
