import type { AppStore } from '../../../store/store';
import { openChoiceOf } from '../openChoiceOf';
import { openChoiceTurnIdOf } from '../openChoiceTurnIdOf';
import { planHereOf } from '../planHereOf';

type Params = {
  readonly state: AppStore;
  readonly startedAtMs: number;
};

export const isBegunBeforeAsk = ({ state, startedAtMs }: Params): boolean => {
  const asking = planHereOf({ state });
  if (asking !== null && asking.status === 'needs') {
    const askedAt = asking.steps.find((step) => step.status === 'needs')?.askedAt;
    return askedAt === undefined || startedAtMs < askedAt;
  }
  const turnId = openChoiceTurnIdOf({ state });
  const items = turnId === null ? [] : (state.voiceTurns[turnId]?.items ?? []);
  const askedAt = openChoiceOf({ items })?.choice.askedAt;
  return askedAt !== undefined && startedAtMs < askedAt;
};
