import type { EffortLevel, ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import type { AutoContext } from '../autoRouting/autoTypes';
import { rankedWeightModels } from './rankedWeightModels';
import { resolveWeightEffort } from './resolveWeightEffort';

export type WeightPick = Readonly<{
  provider: ProviderId;
  model: string;
  weight: WeightClass;
  effort: EffortLevel | null;
  effortAsked: EffortLevel | null;
  isEffortClamped: boolean;
}>;

type Params = {
  readonly provider: ProviderId;
  readonly weight: WeightClass;
  readonly effort?: EffortLevel | null;
  readonly canUseThinker: boolean;
  readonly context: AutoContext;
};

export const providerWeightPick = ({
  provider,
  weight,
  effort = null,
  canUseThinker,
  context,
}: Params): WeightPick | null => {
  const model = rankedWeightModels({ provider, weight, canUseThinker, context })[0];
  if (model === undefined) {
    return null;
  }
  const resolved = resolveWeightEffort({ provider, model: model.key, weight, asked: effort });
  return {
    provider,
    model: model.key,
    weight,
    effort: resolved.effort,
    effortAsked: resolved.asked,
    isEffortClamped: resolved.isClamped,
  };
};
