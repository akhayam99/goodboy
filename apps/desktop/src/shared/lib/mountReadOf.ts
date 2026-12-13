import type { MountId } from '@goodboy/types';

export type RetryMountReadParams = {
  readonly mountId: MountId;
};

export type FactRead = 'reading' | 'read' | 'failed';

type Params = {
  readonly push: FactRead;
  readonly remote: FactRead;
};

export const mountReadOf = ({ push, remote }: Params): FactRead => {
  if (push === 'failed' || remote === 'failed') {
    return 'failed';
  }
  if (push === 'reading' || remote === 'reading') {
    return 'reading';
  }
  return 'read';
};
