import type { Project } from '@goodboy/types';
import type { RepoDivergenceState } from './state';

type Params = {
  readonly state: Pick<RepoDivergenceState, 'repoPull' | 'repoDivergence'>;
  readonly projects: ReadonlyArray<Project>;
};

export const withoutPassedRefusals = ({
  state,
  projects,
}: Params): RepoDivergenceState['repoPull'] => {
  const passed = projects.filter(({ id }) => {
    const pull = state.repoPull[id];
    return (
      pull?.kind === 'refused' &&
      pull.isPassing &&
      state.repoDivergence[id]?.state !== 'fetch-failed'
    );
  });
  if (passed.length === 0) {
    return state.repoPull;
  }
  const repoPull = { ...state.repoPull };
  for (const { id } of passed) {
    delete repoPull[id];
  }
  return repoPull;
};
