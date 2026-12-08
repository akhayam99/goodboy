import type { ModelCostTier, WeightClass } from '@goodboy/types';

export const WEIGHT_CLASS_BY_COST: Readonly<Record<ModelCostTier, WeightClass>> = {
  expensive: 'heavy',
  mid: 'standard',
  cheap: 'light',
};
