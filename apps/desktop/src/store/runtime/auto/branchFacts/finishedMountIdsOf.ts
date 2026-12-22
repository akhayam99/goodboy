import { isUsableMount, type PickableMount } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import type { AutoPorts } from '../ports';

type Params = {
  readonly ports: Pick<AutoPorts, 'readKnownPullRequest' | 'readPullRequestEnded'>;
  readonly sessionId: SessionId;
  readonly mounts: ReadonlyArray<PickableMount>;
};

export const finishedMountIdsOf = async ({
  ports,
  sessionId,
  mounts,
}: Params): Promise<ReadonlyArray<string>> => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }));
  const flags = await Promise.all(
    usable.map(async (mount): Promise<boolean> => {
      const live = await ports.readKnownPullRequest({ sessionId, mountId: mount.id });
      if (live !== null) {
        return false;
      }
      return ports.readPullRequestEnded({ sessionId, mountId: mount.id });
    }),
  );
  return usable.filter((_, index) => flags[index] === true).map((mount) => mount.id);
};
