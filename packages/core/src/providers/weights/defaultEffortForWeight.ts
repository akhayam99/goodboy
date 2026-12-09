import type { EffortLevel, ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { isCuratedProvider } from '../autoRouting/defaults';
import { EFFORT_LADDER } from '../autoRouting/effortLadder';
import { RUNG_OF_WEIGHT } from './rungOfWeight';

const FALLBACK_EFFORT: EffortLevel = 'medium';

type Params = {
  readonly weight: WeightClass;
  readonly provider: ProviderId;
};

export const defaultEffortForWeight = ({ weight, provider }: Params): EffortLevel => {
  const ladder = isCuratedProvider(provider) ? EFFORT_LADDER[provider] : EFFORT_LADDER.anthropic;
  const job = ladder[RUNG_OF_WEIGHT[weight]].find((candidate) => candidate.effort != null);
  return job?.effort ?? FALLBACK_EFFORT;
};
