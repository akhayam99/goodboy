import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { canRepeatTurnOf } from './canRepeatTurnOf';

type Params = {
  readonly entry: VoiceTurnEntry;
};

export type HistoryAction = 'undo' | 'retry' | 'undone' | 'none';

export const historyActionOf = ({ entry }: Params): HistoryAction => {
  if (entry.status === 'undone') {
    return 'undone';
  }
  if (canRepeatTurnOf({ entry })) {
    return 'retry';
  }
  if (entry.status === 'running') {
    return 'none';
  }
  const canUndo = entry.steps.some(
    (step) => step.status === 'done' && (step.undoId !== null || step.inverse !== null),
  );
  return canUndo ? 'undo' : 'none';
};
