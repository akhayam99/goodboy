import type { BranchEntry } from '../../central/branches/branchStoryOf';
import type { BoardRow, BranchBoard } from '../../central/board/boardTypes';

export type BranchListItem = Readonly<{
  id: string;
  row: BoardRow;
  entry: BranchEntry;
}>;

export type BranchListView = Readonly<{
  items: ReadonlyArray<BranchListItem>;
  hiddenCount: number;
  isFoldable: boolean;
}>;

type Params = {
  readonly board: BranchBoard;
  readonly entryByRowId: ReadonlyMap<string, BranchEntry>;
  readonly isAll: boolean;
};

export const branchListOf = ({ board, entryByRowId, isAll }: Params): BranchListView => {
  const rowById = new Map(board.rows.map((row) => [row.id, row]));
  const groups = board.groups.filter((group) => group.id !== 'not-on-branch');
  const total = groups.reduce((sum, group) => sum + group.hiddenCount, 0);
  const ids = groups.flatMap((group) => (isAll ? group.rowIds : group.visibleRowIds));
  return {
    items: ids.flatMap((id): ReadonlyArray<BranchListItem> => {
      const row = rowById.get(id);
      const entry = entryByRowId.get(id);
      return row === undefined || entry === undefined ? [] : [{ id, row, entry }];
    }),
    hiddenCount: isAll ? 0 : total,
    isFoldable: total > 0,
  };
};
