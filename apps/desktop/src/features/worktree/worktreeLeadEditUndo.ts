import { invokeCommand } from '../../shared/lib/invokeCommand';

export type LeadEditUndoParams = Readonly<{
  worktreePath: string;
  expectedBranch: string;
  sha: string;
  parentSha: string;
}>;

export const worktreeLeadEditUndo = ({
  worktreePath,
  expectedBranch,
  sha,
  parentSha,
}: LeadEditUndoParams): Promise<void> =>
  invokeCommand<void>('worktree_lead_edit_undo', {
    args: { worktreePath, expectedBranch, sha, parentSha },
  });
