import type { CleanupDoneEntry } from '../../../store/slices/cleanup/types';

type Params = {
  readonly entries: ReadonlyArray<CleanupDoneEntry>;
};

export const cleanedCopyPathOf = ({ entries }: Params): string | null => {
  const [first] = entries;
  if (first === undefined) {
    return null;
  }
  return first.restore.kind === 'worktree'
    ? first.restore.receipt.trashDir
    : (first.restore.moves[0]?.to ?? null);
};
