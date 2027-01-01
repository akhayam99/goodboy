import { useCallback, useSyncExternalStore } from 'react';
import type { MountId } from '@goodboy/types';
import { liveMounts, type LiveMountsSnapshot } from '../../liveMounts';

type Params = {
  readonly mountId: MountId | null;
};

export const useLiveMounts = ({ mountId }: Params): LiveMountsSnapshot => {
  const subscribe = useCallback(
    (listener: () => void) => liveMounts.subscribe({ listener, mountId }),
    [mountId],
  );
  return useSyncExternalStore(subscribe, liveMounts.snapshot);
};
