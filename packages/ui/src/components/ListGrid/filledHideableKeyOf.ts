import type { ReactNode } from 'react';
import { isFilledCell } from './isFilledCell';
import type { ListGridColumn } from './listGridTemplate';

type Params = {
  readonly cells: ReadonlyArray<ReactNode>;
  readonly columns: ReadonlyArray<ListGridColumn>;
};

export const filledHideableKeyOf = ({ cells, columns }: Params): string =>
  columns
    .flatMap((column, index) =>
      column.shouldHideWhenEmpty === true && isFilledCell({ cell: cells[index] })
        ? [column.key]
        : [],
    )
    .join('\n');
