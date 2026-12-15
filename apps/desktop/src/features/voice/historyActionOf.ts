import type { VoiceHistoryEntry } from '../../store/slices/voice/state';

type Params = {
  readonly entry: VoiceHistoryEntry;
};

export type HistoryAction = 'undo' | 'retry' | 'undone' | 'none';

export const historyActionOf = ({ entry }: Params): HistoryAction => {
  if (entry.status === 'undone') {
    return 'undone';
  }
  if (entry.status === 'failed' || entry.status === 'cancelled' || entry.status === 'stopped') {
    return 'retry';
  }
  if (entry.status !== 'done') {
    return 'none';
  }
  const canUndo = entry.steps.some(
    (step) => step.status === 'done' && (step.undoId !== null || step.inverse !== null),
  );
  return canUndo ? 'undo' : 'none';
};
