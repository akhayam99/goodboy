import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { mountOwnerOf } from './mountOwnerOf';

type Params = {
  readonly state: AppStore;
  readonly mountId: string;
};

export const mountLabelOf = ({ state, mountId }: Params): string => {
  const owner = mountOwnerOf({ state, mountId });
  if (owner === null) {
    return 'the branch';
  }
  if (owner.view.branch !== '') {
    return owner.view.branch;
  }
  return projectById(state.projects, owner.view.projectId)?.name ?? owner.view.mountName;
};
