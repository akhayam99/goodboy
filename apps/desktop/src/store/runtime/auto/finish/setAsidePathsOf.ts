import { formatError } from '@goodboy/ui';
import { worktreeSetAsidePaths } from '../../../../features/worktree/worktreeSetAsidePaths';
import type { SetAsidePathsOutcome, SetAsidePathsParams } from '../ports';

export const setAsidePathsOf = async ({
  worktreePath,
  base,
  paths,
  message,
}: SetAsidePathsParams): Promise<SetAsidePathsOutcome> => {
  try {
    const done = await worktreeSetAsidePaths({ worktreePath, base, paths, message });
    return { kind: 'set_aside', patch: done.patch, head: done.head, isCommitted: done.isCommitted };
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
};
