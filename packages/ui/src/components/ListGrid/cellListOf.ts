import type { ReactNode } from 'react';
import type { ListGridRowProps } from './ListGridRow';
import type { ListGridColumn } from './listGridTemplate';

type Params = {
  readonly cells: ListGridRowProps['cells'];
  readonly columns: ReadonlyArray<ListGridColumn>;
};

export const cellListOf = ({ cells, columns }: Params): ReadonlyArray<ReactNode> => {
  if (!('byKey' in cells)) {
    return cells;
  }
  return columns.map((column) => cells.byKey[column.key] ?? null);
};
