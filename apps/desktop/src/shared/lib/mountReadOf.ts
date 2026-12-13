import type { MountId } from '@goodboy/types';

export type RetryMountReadParams = {
  readonly mountId: MountId;
};

export type FactRead = 'reading' | 'read' | 'failed';

type Params = {
  readonly push: FactRead;
  readonly github: FactRead;
  readonly isGithubOffline: boolean;
};

export const mountReadOf = ({ push, github, isGithubOffline }: Params): FactRead => {
  const remote: FactRead = isGithubOffline ? 'read' : github;
  if (push === 'failed' || remote === 'failed') {
    return 'failed';
  }
  if (push === 'reading' || remote === 'reading') {
    return 'reading';
  }
  return 'read';
};
