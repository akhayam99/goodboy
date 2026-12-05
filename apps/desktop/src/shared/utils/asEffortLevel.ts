import { isEffortLevel, type EffortLevel } from '@goodboy/types';

type Params = {
  readonly value: string | undefined | null;
};

export const asEffortLevel = ({ value }: Params): EffortLevel | null =>
  value != null && isEffortLevel(value) ? value : null;
