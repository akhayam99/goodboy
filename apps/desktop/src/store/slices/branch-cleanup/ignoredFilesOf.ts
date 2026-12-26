import { IGNORED_FILES_REASON } from '../../../features/worktree/ignoredFilesReason';
import { worktreeFolderFacts } from '../../../features/worktree/worktree';

type Params = {
  readonly reason: string | null;
  readonly repoRoot: string;
  readonly path: string | null;
};

export const ignoredFilesOf = async ({
  reason,
  repoRoot,
  path,
}: Params): Promise<string | null> => {
  if (reason === null || path === null || !reason.includes(IGNORED_FILES_REASON)) {
    return null;
  }
  const [facts] = await worktreeFolderFacts({ requests: [{ repoRoot, path }] }).catch(() => []);
  if (facts === undefined || facts.ignoredSample === null) {
    return null;
  }
  const more = facts.ignoredFiles - 1;
  return more > 0 ? `${facts.ignoredSample} and ${more} more` : facts.ignoredSample;
};
