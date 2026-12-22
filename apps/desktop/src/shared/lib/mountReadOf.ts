import type { MountId } from '@goodboy/types';
import type { FactRead } from './factRead';

export type RetryMountReadParams = {
  readonly mountId: MountId;
};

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
