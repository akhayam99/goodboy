import { isUsableMount, type PickableMount } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { isPlaceMount } from '../mount/isPlaceMount';
import type { AutoPorts } from '../ports';
import type { PullRequestEnd } from './pullRequestEnd';

type Params = {
  readonly ports: Pick<AutoPorts, 'readKnownPullRequest' | 'readPullRequestEnded'>;
  readonly sessionId: SessionId;
  readonly mounts: ReadonlyArray<PickableMount>;
};

export type FinishedMount = Readonly<{
  mountId: string;
  end: PullRequestEnd;
}>;

export const finishedMountsOf = async ({
  ports,
  sessionId,
  mounts,
}: Params): Promise<ReadonlyArray<FinishedMount>> => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }) && !isPlaceMount({ mount }));
  const ends = await Promise.all(
    usable.map(async (mount): Promise<PullRequestEnd | null> => {
      const query = { sessionId, mountId: mount.id, branch: mount.branch };
      const live = await ports.readKnownPullRequest(query);
      if (live !== null) {
        return null;
      }
      return ports.readPullRequestEnded(query);
    }),
  );
  return usable.flatMap((mount, index): ReadonlyArray<FinishedMount> => {
    const end = ends[index];
    return end === null || end === undefined ? [] : [{ mountId: mount.id, end }];
  });
};
