import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { doneLineOf } from './doneLineOf';
import { stepTextOf } from './stepTextOf';

type Params = {
  readonly turn: VoiceTurnEntry;
};

export const foldedLineOf = ({ turn }: Params): string | null => {
  if (turn.steps.length < 2) {
    return null;
  }
  if (turn.status === 'undone') {
    return turn.outcome;
  }
  if (turn.status !== 'done' || turn.steps.some((step) => step.status !== 'done')) {
    return null;
  }
  const texts = turn.steps.map((step) => step.text);
  return (
    doneLineOf({ texts }) ??
    `${stepTextOf({ text: texts[0] ?? '', status: 'done' })} and ${texts.length - 1} more`
  );
};
