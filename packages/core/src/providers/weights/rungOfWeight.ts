import type { WeightClass } from '@goodboy/types/weights';
import type { Rung } from '../autoRouting/effortLadder';

export const RUNG_OF_WEIGHT: Readonly<Record<WeightClass, Rung>> = {
  heavy: 'top',
  standard: 'standard',
  light: 'light',
};
