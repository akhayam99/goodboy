export const DELETE_REMOVED_LINE = 'Removed: transcript, file versions, images.';

export const DELETE_CANNOT_UNDO = "This can't be undone.";

export const ARCHIVE_FIRST_REASON = 'Archive it first';

export const DELETE_WAITS_LINE = "Delete can't be undone, so it waits in the archive.";

type KeptLineParams = {
  readonly isBranchless: boolean;
};

export const deleteKeptLine = ({ isBranchless }: KeptLineParams): string =>
  isBranchless ? 'Kept: cost.' : 'Kept: branches, cost, uncommitted worktrees.';
