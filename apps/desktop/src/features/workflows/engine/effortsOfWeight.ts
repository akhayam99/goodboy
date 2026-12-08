import {
  MODEL_CATALOGS,
  modelEffortLevels,
  weightClassOf,
  type ModelWeightOverrides,
} from '@goodboy/core/providers';
import { EFFORT_LEVELS, type EffortLevel, type ProviderId, type WeightClass } from '@goodboy/types';

type Params = {
  readonly weight: WeightClass;
  readonly providers: ReadonlyArray<ProviderId>;
  readonly overrides?: ModelWeightOverrides | null;
};

export const effortsOfWeight = ({
  weight,
  providers,
  overrides = null,
}: Params): ReadonlyArray<EffortLevel> => {
  const offered = new Set<EffortLevel>();
  for (const provider of providers) {
    for (const model of MODEL_CATALOGS[provider]) {
      if (weightClassOf({ model, overrides }) !== weight) {
        continue;
      }
      for (const level of modelEffortLevels({ model: model.key, provider }) ?? []) {
        offered.add(level);
      }
    }
  }
  return EFFORT_LEVELS.filter((level) => offered.has(level));
};
