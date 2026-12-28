import type { PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';

type StatusParams = {
  readonly worktreePath: string;
};

type StatusReader = (params: StatusParams) => Promise<Readonly<{ mainDistance?: GitDistance }>>;

type Params = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly readStatus: StatusReader;
};

const MANY_COMMITS = 10;

export const behindBaseLineOf = async ({ mounts, readStatus }: Params): Promise<string> => {
  const settled = await Promise.allSettled(
    mounts.map(async (mount): Promise<ReadonlyArray<string>> => {
      const { mainDistance } = await readStatus({ worktreePath: mount.worktreePath ?? '' });
      return mainDistance?.kind === 'known' && mainDistance.behind >= MANY_COMMITS
        ? [`${mount.id} (branch ${mount.branch}, ${mainDistance.behind} commits)`]
        : [];
    }),
  );
  const entries = settled.flatMap((entry) => (entry.status === 'fulfilled' ? entry.value : []));
  return entries.length === 0
    ? ''
    : `\nBEHIND THE BASE: ${entries.join('; ')}. An agent there works on old code. For new work open a new branch with a mount block: it starts from the newest base. If the task needs that branch, have a git job bring it up to date first, and tell the user in one line.`;
};
