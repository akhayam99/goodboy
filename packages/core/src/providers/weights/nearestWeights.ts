import type { WeightClass } from '@goodboy/types/weights';

export const NEAREST_WEIGHTS: Readonly<Record<WeightClass, ReadonlyArray<WeightClass>>> = {
  heavy: ['standard', 'light'],
  standard: ['heavy', 'light'],
  light: ['standard', 'heavy'],
};
