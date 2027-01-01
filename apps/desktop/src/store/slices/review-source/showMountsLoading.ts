import type { MountId, SessionId } from '@goodboy/types';
import type { MountGithubState } from '../../types';
import type { SliceDeps } from '../../slice-types';
import { applyMountGithub } from '../github/mountGithub';
import { pendingMountGithubOf } from '../github/pendingMountGithubOf';
import type { MountTarget } from '../project-mounts/mountRequests';

export type LoadingMount = Readonly<{
  sessionId: SessionId;
  mount: MountTarget;
}>;

type Params = Pick<SliceDeps, 'set'> & {
  readonly mounts: ReadonlyArray<LoadingMount>;
};

type StopShowing = () => void;

export const showMountsLoading = ({ set, mounts }: Params): StopShowing => {
  const shown = new Map<MountId, MountGithubState>();
  for (const { sessionId, mount } of mounts) {
    set((state) => {
      const github = pendingMountGithubOf({ mount, existing: state.mountGithub[mount.id] });
      shown.set(mount.id, github);
      return applyMountGithub({ state, sessionId, mountId: mount.id, github });
    });
  }
  return () => {
    for (const { sessionId, mount } of mounts) {
      set((state) => {
        const current = state.mountGithub[mount.id];
        return current === undefined || current !== shown.get(mount.id)
          ? state
          : applyMountGithub({
              state,
              sessionId,
              mountId: mount.id,
              github: { ...current, loading: false },
            });
      });
    }
  };
};
