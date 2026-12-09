import type { ModelCostTier } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';

export const WEIGHT_CLASS_BY_COST: Readonly<Record<ModelCostTier, WeightClass>> = {
  expensive: 'heavy',
  mid: 'standard',
  cheap: 'light',
};
