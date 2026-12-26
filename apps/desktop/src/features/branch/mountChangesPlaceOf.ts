import type { MountId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { lensPlace } from '../../store/slices/navigation/canonicalLocation';
import type { Place } from '../../store/slices/navigation/types';
import { selectMountById } from '../../store/slices/project-mounts/selectors';
import { branchTabPlaceOf } from './branchTabPlaceOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
};

export const mountChangesPlaceOf = ({ state, sessionId, mountId }: Params): Place => {
  const mount = mountId === null ? null : selectMountById({ state, sessionId, mountId });
  return mount === null
    ? lensPlace({ state, sessionId, lens: 'files' })
    : branchTabPlaceOf({ sessionId, mountId: mount.mountId, tab: 'files' });
};
