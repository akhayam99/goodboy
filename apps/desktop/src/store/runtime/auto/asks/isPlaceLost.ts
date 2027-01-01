import type { AutoDelegation } from '@goodboy/db';
import type { PickableMount } from '@goodboy/core/auto';
import { delegationMountIdOf } from '../../../../features/auto/delegationMountIdOf';

type Params = {
  readonly code: string;
  readonly delegation: AutoDelegation;
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly isNo: boolean;
};

export const isPlaceLost = ({ code, delegation, mounts, isNo }: Params): boolean => {
  if (code !== 'mount_missing') {
    return false;
  }
  const mountId = delegationMountIdOf({ delegation });
  return isNo || !mounts.some(({ id }) => id === mountId);
};
