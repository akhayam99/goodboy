import type { SetFn } from './types';
import type { VoiceHistoryEntry } from './state';

type AppendChange = {
  readonly kind: 'append';
  readonly entry: VoiceHistoryEntry;
};

type UndoneChange = {
  readonly kind: 'undone';
  readonly entryId: string;
};

type UndoGoneChange = {
  readonly kind: 'undoGone';
  readonly entryId: string;
};

export type HistoryChange = AppendChange | UndoneChange | UndoGoneChange;

type Params = {
  readonly set: SetFn;
  readonly change: HistoryChange;
};

const KEPT = 200;

export const writeHistory = ({ set, change }: Params): void => {
  if (change.kind === 'append') {
    set((state) => ({ voiceHistory: [change.entry, ...state.voiceHistory].slice(0, KEPT) }));
    return;
  }
  const isDone = change.kind === 'undone';
  set((state) => ({
    voiceHistory: state.voiceHistory.map((entry) =>
      entry.id === change.entryId
        ? { ...entry, status: isDone ? 'undone' : entry.status, undoId: null }
        : entry,
    ),
  }));
};
