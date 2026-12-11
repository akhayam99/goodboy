import type { EffortAxis, ModelAxes } from '@goodboy/types';

type Params = {
  readonly axes: Pick<ModelAxes, 'effort'>;
};

export const visibleEffortOf = ({ axes }: Params): EffortAxis | null => {
  if (axes.effort == null) {
    return null;
  }
  const levels = axes.effort.levels.filter(({ available }) => available);
  if (levels.length === 0) {
    return null;
  }
  return { ...axes.effort, levels };
};
