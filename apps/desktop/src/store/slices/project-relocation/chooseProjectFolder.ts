import type { ProjectId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly projectId: ProjectId;
};

export const chooseProjectFolder =
  ({ set, get }: SliceDeps) =>
  ({ projectId }: Params): Promise<'moved' | 'cancelled'> =>
    Promise.reject(new Error('not built yet', { cause: { set, get, projectId } }));
