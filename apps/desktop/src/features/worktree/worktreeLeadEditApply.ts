import type { LeadEditFile } from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';

export type LeadEditApplyPart = Readonly<{
  file: string;
  oldText: string;
  newText: string;
}>;

export type LeadEditApplyParams = Readonly<{
  worktreePath: string;
  expectedBranch: string;
  baseBranch: string | null;
  isOwnCheckout: boolean;
  message: string;
  edits: ReadonlyArray<LeadEditApplyPart>;
}>;

export type LeadEditApplied = Readonly<{
  sha: string;
  parentSha: string;
  branch: string;
  files: ReadonlyArray<LeadEditFile>;
}>;

export const worktreeLeadEditApply = ({
  worktreePath,
  expectedBranch,
  baseBranch,
  isOwnCheckout,
  message,
  edits,
}: LeadEditApplyParams): Promise<LeadEditApplied> =>
  invokeCommand<LeadEditApplied>('worktree_lead_edit_apply', {
    args: { worktreePath, expectedBranch, baseBranch, isOwnCheckout, message, edits },
  });
