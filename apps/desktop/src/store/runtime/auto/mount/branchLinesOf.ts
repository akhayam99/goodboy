import type { PickableMount } from '@goodboy/core/auto';
import type { GitDistance } from '@goodboy/types';
import { behindBaseLineOf } from './behindBaseLineOf';
import { divergedLineOf } from './divergedLineOf';

type StatusParams = {
  readonly worktreePath: string;
};

type Distances = Readonly<{ upstreamDistance?: GitDistance; mainDistance?: GitDistance }>;

type Params = {
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly readStatus: (params: StatusParams) => Promise<Distances>;
};

export const branchLinesOf = async ({ mounts, readStatus }: Params): Promise<string> => {
  const reads = new Map<string, Promise<Distances>>();
  const readOnce = ({ worktreePath }: StatusParams): Promise<Distances> => {
    const read = reads.get(worktreePath) ?? readStatus({ worktreePath });
    reads.set(worktreePath, read);
    return read;
  };
  const lines = await Promise.all([
    divergedLineOf({ mounts, readStatus: readOnce }),
    behindBaseLineOf({ mounts, readStatus: readOnce }),
  ]);
  return lines.join('');
};
