import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { historyOutcomeOf } from './historyOutcomeOf';

type Params = {
  readonly turn: VoiceTurnEntry;
};

const ANSWERING = /^(?:ask|help)\./;

export const answerHeadlineOf = ({ turn }: Params): string | null => {
  const isAnswered =
    turn.status === 'done' &&
    turn.steps.some((step) => step.status === 'done' && ANSWERING.test(step.commandId));
  return isAnswered && turn.outcome !== historyOutcomeOf({ status: 'done', steps: turn.steps })
    ? turn.outcome
    : null;
};
