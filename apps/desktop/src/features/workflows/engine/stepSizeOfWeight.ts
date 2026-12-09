import type { StepSize } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';

type Params = {
  readonly weight: WeightClass;
};

const SIZE_OF_WEIGHT: Readonly<Record<WeightClass, StepSize>> = {
  light: 'small',
  standard: 'medium',
  heavy: 'large',
};

export const stepSizeOfWeight = ({ weight }: Params): StepSize => SIZE_OF_WEIGHT[weight];
