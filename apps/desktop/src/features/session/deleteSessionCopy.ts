import { countNoun } from '../../shared/utils/countNoun';

export const DELETE_REMOVED_LINE = 'Removed: transcript, file versions, images.';

export const DELETE_CANNOT_UNDO = "This can't be undone.";

export const ARCHIVE_FIRST_REASON = 'Archive it first';

export const DELETE_WAITS_LINE = "Delete can't be undone, so it waits in the archive.";

type KeptLineParams = {
  readonly isBranchless: boolean;
};

export const deleteKeptLine = ({ isBranchless }: KeptLineParams): string =>
  isBranchless ? 'Kept: cost.' : 'Kept: branches, cost, uncommitted worktrees.';

type StopsLineParams = {
  readonly runningAgentCount: number;
};

export const deleteStopsLine = ({ runningAgentCount }: StopsLineParams): string | null =>
  runningAgentCount === 0
    ? null
    : `Stops ${countNoun({ count: runningAgentCount, one: 'agent' })} first.`;
