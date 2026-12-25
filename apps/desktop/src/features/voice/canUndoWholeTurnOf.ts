import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { historyActionOf } from './historyActionOf';

type Params = {
  readonly turn: VoiceTurnEntry;
};

export const canUndoWholeTurnOf = ({ turn }: Params): boolean =>
  historyActionOf({ entry: turn }) === 'undo' &&
  turn.steps.every(
    (step) =>
      step.status !== 'done' ||
      step.undoId !== null ||
      step.inverse !== null ||
      (step.touched.length > 0 && step.touched.every((touched) => touched.kind === 'place')),
  );
