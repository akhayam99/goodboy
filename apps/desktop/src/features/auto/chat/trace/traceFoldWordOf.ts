import type { TraceFoldRow } from './traceFoldTypes';

type Params = {
  readonly row: TraceFoldRow;
};

export const traceFoldWordOf = ({ row }: Params): string => {
  if (row.isOpen) {
    return 'Fold';
  }
  return row.foldKind === 'all' ? 'Show steps' : 'Show';
};
