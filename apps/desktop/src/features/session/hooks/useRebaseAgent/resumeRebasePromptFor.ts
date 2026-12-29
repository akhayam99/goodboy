import { queryCallOf } from '@goodboy/core/query-call';
import type { MountId } from '@goodboy/types';
import { rebaseMountLineFor } from './rebaseMountLineFor';

type Params = {
  readonly baseBranch: string;
  readonly mountId: MountId;
  readonly worktreePath: string;
  readonly isWindows: boolean;
};

export const resumeRebasePromptFor = ({
  baseBranch,
  mountId,
  worktreePath,
  isWindows,
}: Params): string =>
  [
    `A rebase of this session branch onto origin/${baseBranch} stopped halfway. Finish it.`,
    rebaseMountLineFor({ mountId, worktreePath }),
    '- Read git status to find the conflicting files.',
    "- Resolve each conflict by favoring the branch's intent, stage it, and run git rebase --continue until the rebase finishes.",
    "- Run the repository's typecheck to confirm nothing broke.",
    `- Push the rebased branch with ${queryCallOf({ isWindows })} github push --mount ${mountId} --force-with-lease; fall back to git push --force-with-lease only if the bridge is unavailable.`,
    '- Never merge and never touch other branches.',
    '- If a conflict cannot be resolved confidently, stop and report the conflicting files.',
  ].join('\n');
