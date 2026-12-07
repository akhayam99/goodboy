import type { Session } from '@goodboy/types';
import type { SessionMountHydration } from './sessionMountHydration';

type Params = {
  readonly session: Session;
  readonly hydration: SessionMountHydration;
};

export const sessionAfterHydration = ({ session, hydration }: Params): Session => {
  if (hydration.repair !== undefined) {
    return {
      ...session,
      activeMountId: hydration.repair.mountId,
      activeProjectId: hydration.repair.projectId,
    };
  }
  if (!hydration.isActiveProjectInvalid) {
    return session;
  }
  const { activeProjectId: _drop, ...validSession } = session;
  return validSession;
};
