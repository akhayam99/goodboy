import type { StepSize, WeightClass } from '@goodboy/types';

type Params = {
  readonly weight: WeightClass;
};

const SIZE_OF_WEIGHT: Readonly<Record<WeightClass, StepSize>> = {
  light: 'small',
  standard: 'medium',
  heavy: 'large',
};

export const stepSizeOfWeight = ({ weight }: Params): StepSize => SIZE_OF_WEIGHT[weight];
