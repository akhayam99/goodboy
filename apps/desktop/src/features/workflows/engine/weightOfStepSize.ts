import type { StepSize } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';

type Params = {
  readonly size: StepSize | null | undefined;
};

const WEIGHT_OF_SIZE: Readonly<Record<StepSize, WeightClass>> = {
  small: 'light',
  medium: 'standard',
  large: 'heavy',
};

export const weightOfStepSize = ({ size }: Params): WeightClass | null =>
  size == null ? null : WEIGHT_OF_SIZE[size];
