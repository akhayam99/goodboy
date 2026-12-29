import type { ProjectId } from '@goodboy/types';
import type { RepoPull } from '../../../store/slices/repo-divergence/state';
import { announceDataChanged } from './index';

type Params = {
  readonly projectId: ProjectId;
  readonly pull: RepoPull | null;
};

export const announceRepoPull = ({ projectId, pull }: Params): void => {
  announceDataChanged({ change: { kind: 'repo-pull', projectId, pull } }).catch((error: unknown) =>
    console.warn('telling the other windows failed', error),
  );
};
