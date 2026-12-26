import type { MountId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { gitlabMountOf } from '../../../../store/slices/mount-request/requestOf';
import { isMrHeldByThreads } from '../../../integrations/gitlab/isMrHeldByThreads';

type Params = {
  readonly mountId: MountId | null;
};

export const useIsRequestHeld = ({ mountId }: Params): boolean =>
  useAppStore((state) => {
    const mr = mountId === null ? null : (gitlabMountOf({ state, mountId })?.mr ?? null);
    return mr !== null && mr.state === 'opened' && isMrHeldByThreads({ mr });
  });
