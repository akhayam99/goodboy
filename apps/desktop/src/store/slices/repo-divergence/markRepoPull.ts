import type { ProjectId } from '@goodboy/types';
import type { RepoPull } from './state';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly projectId: ProjectId;
  readonly pull: RepoPull | null;
};

export const markRepoPull = ({ set, projectId, pull }: Params): void => {
  set((state) => {
    const { [projectId]: _dropped, ...rest } = state.repoPull;
    return { repoPull: pull === null ? rest : { ...rest, [projectId]: pull } };
  });
};
