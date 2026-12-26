import type { MountId, SessionId } from '@goodboy/types';
import {
  isMountCompleted,
  type MountRowState,
} from '../../../../../store/slices/project-mounts/mountRowModel';

type Params = {
  readonly state: MountRowState;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
};

export const hasOtherOpenBranchOf = ({ state, sessionId, mountId }: Params): boolean =>
  (state.sessionProjectMounts[sessionId] ?? []).some(
    (mount) =>
      mount.isAttached &&
      mount.mountId !== undefined &&
      mount.mountId !== mountId &&
      !isMountCompleted({ state, mountId: mount.mountId }),
  );
