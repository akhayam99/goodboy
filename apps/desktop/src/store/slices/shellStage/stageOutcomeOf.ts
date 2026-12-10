import type { StageRefusal } from './stageRefusal';
import type { StageSettled } from './changeShellStage';
import type { StageOutcome } from './types';

type Params = {
  readonly settled: StageSettled | null;
  readonly refusal: StageRefusal;
};

export const stageOutcomeOf = ({ settled, refusal }: Params): StageOutcome => {
  if (settled === null) {
    return { isDone: false, sentence: null };
  }
  return settled.isChanged
    ? { isDone: true, sentence: null }
    : { isDone: false, sentence: refusal.sentence };
};
