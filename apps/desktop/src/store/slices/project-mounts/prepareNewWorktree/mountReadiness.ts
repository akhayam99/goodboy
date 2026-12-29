import type { MountId } from '@goodboy/types';

type MountParams = {
  readonly mountId: MountId;
};

type TrackParams = MountParams & {
  readonly ready: Promise<void>;
};

const createMountReadiness = () => {
  const pending = new Map<MountId, Promise<void>>();
  const track = ({ mountId, ready }: TrackParams): void => {
    const tracked = ready.finally(() => {
      pending.delete(mountId);
    });
    pending.set(mountId, tracked);
  };
  const wait = ({ mountId }: MountParams): Promise<void> =>
    pending.get(mountId) ?? Promise.resolve();
  const pendingIds = (): ReadonlyArray<MountId> => [...pending.keys()];
  return { track, wait, pendingIds };
};

export const mountReadiness = createMountReadiness();
