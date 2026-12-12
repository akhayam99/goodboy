import type { EffortAxis, EffortLevel, ModelAxes } from '@goodboy/types';

type Params = {
  readonly axes: Pick<ModelAxes, 'effort'>;
  readonly activeLevel?: EffortLevel | null;
};

export const visibleEffortOf = ({ axes, activeLevel = null }: Params): EffortAxis | null => {
  if (axes.effort == null) {
    return null;
  }
  const levels = axes.effort.levels.filter(
    (entry) => entry.available || entry.level === activeLevel,
  );
  if (levels.length === 0) {
    return null;
  }
  return { ...axes.effort, levels };
};
