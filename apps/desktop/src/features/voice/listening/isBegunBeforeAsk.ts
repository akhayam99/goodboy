import type { AppStore } from '../../../store/store';
import { planHereOf } from '../planHereOf';

type Params = {
  readonly state: AppStore;
  readonly startedAtMs: number;
};

export const isBegunBeforeAsk = ({ state, startedAtMs }: Params): boolean => {
  const asking = planHereOf({ state });
  if (asking === null || asking.status !== 'needs') {
    return false;
  }
  const askedAt = asking.steps.find((step) => step.status === 'needs')?.askedAt;
  return askedAt === undefined || startedAtMs < askedAt;
};
