import type { SessionId, SessionMountView } from '@goodboy/types';
import { sessionMountViews } from '../../../store/slices/project-mounts/mountRowModel';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly mountId: string;
};

export type MountOwner = {
  readonly sessionId: SessionId;
  readonly view: SessionMountView;
};

export const mountOwnerOf = ({ state, mountId }: Params): MountOwner | null => {
  for (const session of state.sessions) {
    const view = sessionMountViews({ state, sessionId: session.id }).find(
      (candidate) => candidate.id === mountId,
    );
    if (view !== undefined) {
      return { sessionId: session.id, view };
    }
  }
  return null;
};
