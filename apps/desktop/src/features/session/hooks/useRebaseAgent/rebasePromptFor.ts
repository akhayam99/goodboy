import { queryCallOf } from '@goodboy/core/query-call';
import type { MountId } from '@goodboy/types';
import { rebaseMountLineFor } from './rebaseMountLineFor';

type Params = {
  readonly baseBranch: string;
  readonly mountId: MountId;
  readonly worktreePath: string;
  readonly isWindows: boolean;
};

export const rebasePromptFor = ({ baseBranch, mountId, worktreePath, isWindows }: Params): string =>
  [
    `Rebase this session branch onto origin/${baseBranch}.`,
    rebaseMountLineFor({ mountId, worktreePath }),
    `- Fetch origin ${baseBranch} before rebasing.`,
    `- Rebase the session branch onto origin/${baseBranch} and resolve conflicts by favoring the branch's intent.`,
    "- Run the repository's typecheck to confirm nothing broke.",
    `- Push the rebased branch with ${queryCallOf({ isWindows })} github push --mount ${mountId} --force-with-lease; fall back to git push --force-with-lease only if the bridge is unavailable.`,
    '- Never merge and never touch other branches.',
    '- If a conflict cannot be resolved confidently, stop and report the conflicting files.',
  ].join('\n');
