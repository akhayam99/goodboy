import type { AutoOutboxRow, AutoTree } from '@goodboy/db';

type Params = {
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

export const askTimesOf = ({ tree, rows }: Params): ReadonlyArray<number> =>
  rows
    .filter(
      (row) =>
        row.kind === 'user' &&
        row.generation === tree.generation &&
        (row.state === 'pending' || row.state === 'accepted'),
    )
    .map((row) => row.createdAt)
    .sort((first, second) => first - second);
