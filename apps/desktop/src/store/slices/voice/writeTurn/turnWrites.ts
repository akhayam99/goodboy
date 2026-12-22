import type { VoiceTurnEntry } from '../state';
import type { SetFn } from '../types';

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

type BeginParams = {
  readonly id: string;
};

type ShowParams = {
  readonly set: SetFn;
  readonly entry: VoiceTurnEntry;
};

type SettleParams = ShowParams & {
  readonly write: number;
  readonly isSaved: boolean;
};

const KEPT = 1000;

const tracks = new Map<string, Track>();

const showEntry = ({ set, entry }: ShowParams): void =>
  set((state) => {
    const isKnown = state.voiceTurns[entry.id] !== undefined;
    const ids = isKnown ? state.voiceTurnIds : [entry.id, ...state.voiceTurnIds];
    const voiceTurns = { ...state.voiceTurns, [entry.id]: entry };
    const dropped = new Set(
      ids.filter((id) => voiceTurns[id]?.workspaceId === entry.workspaceId).slice(KEPT),
    );
    for (const id of dropped) {
      delete voiceTurns[id];
    }
    return { voiceTurns, voiceTurnIds: ids.filter((id) => !dropped.has(id)) };
  });

const beginTurnWrite = ({ id }: BeginParams): number => {
  const track = tracks.get(id) ?? {
    issued: 0,
    shown: 0,
    saved: null,
    pending: new Set<number>(),
  };
  tracks.set(id, track);
  track.issued += 1;
  track.pending.add(track.issued);
  return track.issued;
};

const settleTurnWrite = ({ set, entry, write, isSaved }: SettleParams): void => {
  const track = tracks.get(entry.id);
  if (track === undefined) {
    return;
  }
  track.pending.delete(write);
  if (track.pending.size === 0) {
    tracks.delete(entry.id);
  }
  if (isSaved && (track.saved === null || track.saved.write < write)) {
    track.saved = { write, entry };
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

export const turnWrites = { begin: beginTurnWrite, settle: settleTurnWrite };
