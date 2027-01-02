import type { SessionId } from '@goodboy/types';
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
  for (const { sessionId, mount } of mounts) {
    set((state) =>
      applyMountGithub({
        state,
        sessionId,
        mountId: mount.id,
        github: pendingMountGithubOf({ mount, existing: state.mountGithub[mount.id] }),
      }),
    );
  }
  return () => {
    for (const { sessionId, mount } of mounts) {
      set((state) => {
        const current = state.mountGithub[mount.id];
        return current?.loading !== true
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
