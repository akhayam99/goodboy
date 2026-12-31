import { formatInteger } from '../../../shared/utils/formatInteger';

type Params = {
  readonly count: number;
  readonly failedCount: number;
};

export const earlierStepsTextOf = ({ count, failedCount }: Params): string => {
  const text = `${formatInteger(count)} earlier ${count === 1 ? 'step' : 'steps'}`;
  return failedCount === 0 ? text : `${text}, ${formatInteger(failedCount)} failed`;
};
