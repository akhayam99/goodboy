import type { CatalogModel } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { modelWeightId } from './modelWeightId';
import { WEIGHT_CLASS_BY_COST } from './weightClassByCost';
import { WEIGHT_CLASS_BY_MODEL } from './weightClassByModel';

export type ModelWeightOverrides = Readonly<Record<string, WeightClass>>;

type Params = {
  readonly model: CatalogModel;
  readonly overrides?: ModelWeightOverrides | null;
};

export const weightClassOf = ({ model, overrides = null }: Params): WeightClass => {
  const id = modelWeightId({ provider: model.provider, key: model.key });
  const moved = overrides?.[id];
  if (moved != null) {
    return moved;
  }
  const exception = WEIGHT_CLASS_BY_MODEL[id];
  if (exception != null) {
    return exception.weight;
  }
  return WEIGHT_CLASS_BY_COST[model.presentation.costTier];
};
