export const DISCARD_FIX_ERROR = {
  missing: 'This comment is no longer in Comments',
  decided: 'Undo the decision on this comment first',
  noFix: 'This comment has no proposed fix to discard',
  onBranch:
    "This fix is already on the branch, so it can't be discarded. Revert it on the branch first",
  sharedDecided:
    'This fix also answers a comment you already decided. Undo that decision first, or keep the fix',
  otherWorktree: 'This fix was made in another worktree. Open that branch to discard it',
  noReadyFix: 'This comment has no ready fix to reply to',
  notRestored:
    "The reply didn't start. This comment changed in the meantime, so its old fix was not put back",
} as const;
