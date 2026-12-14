import type { PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';

type StatusParams = {
  readonly worktreePath: string;
};

type StatusReader = (params: StatusParams) => Promise<Readonly<{ upstreamDistance?: GitDistance }>>;

type Params = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly readStatus: StatusReader;
};

type EntryParams = {
  readonly mount: PickableMount;
  readonly distance: GitDistance | undefined;
};

const divergedEntryOf = ({ mount, distance }: EntryParams): ReadonlyArray<string> =>
  distance !== undefined && distance.kind === 'known' && distance.ahead > 0 && distance.behind > 0
    ? [
        `${mount.id} (branch ${mount.branch}, ${distance.ahead} ahead and ${distance.behind} behind its remote copy)`,
      ]
    : [];

export const divergedLineOf = async ({ mounts, readStatus }: Params): Promise<string> => {
  const settled = await Promise.allSettled(
    mounts.map(async (mount) =>
      divergedEntryOf({
        mount,
        distance: (await readStatus({ worktreePath: mount.worktreePath ?? '' })).upstreamDistance,
      }),
    ),
  );
  const entries = settled.flatMap((entry) => (entry.status === 'fulfilled' ? entry.value : []));
  return entries.length === 0
    ? ''
    : `\nDIVERGED BRANCHES: ${entries.join('; ')}. A push of one replaces what the remote copy holds, and no agent can run it. If the user asks you to push it, say in one line that the user has "Push over origin" under Next for it. Do not plan or delegate that push.`;
};
