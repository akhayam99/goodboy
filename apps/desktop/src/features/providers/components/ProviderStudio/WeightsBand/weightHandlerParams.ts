import type { WeightClass } from '@goodboy/types/weights';
import type { WeightRow } from './weightColumnsOf';

export type WeightMoveParams = {
  readonly row: WeightRow;
  readonly weight: WeightClass;
};

export type WeightSwitchParams = {
  readonly row: WeightRow;
  readonly isOn: boolean;
};
