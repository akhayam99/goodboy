import { isUsableMount, type DivergedMount, type PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';

type StatusParams = {
  readonly worktreePath: string;
};

type StatusReader = (params: StatusParams) => Promise<Readonly<{ upstreamDistance?: GitDistance }>>;

type Params = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly readStatus: StatusReader;
};

type DistanceParams = {
  readonly mount: PickableMount;
  readonly distance: GitDistance | undefined;
};

const divergedOf = ({ mount, distance }: DistanceParams): DivergedMount | null =>
  distance !== undefined && distance.kind === 'known' && distance.ahead > 0 && distance.behind > 0
    ? { id: mount.id, branch: mount.branch, ahead: distance.ahead, behind: distance.behind }
    : null;

export const readDivergedMounts = async ({
  mounts,
  readStatus,
}: Params): Promise<ReadonlyArray<DivergedMount>> => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }));
  const settled = await Promise.allSettled(
    usable.map(async (mount) => {
      const status = await readStatus({ worktreePath: mount.worktreePath ?? '' });
      return divergedOf({ mount, distance: status.upstreamDistance });
    }),
  );
  return settled.flatMap((entry) =>
    entry.status === 'fulfilled' && entry.value !== null ? [entry.value] : [],
  );
};
