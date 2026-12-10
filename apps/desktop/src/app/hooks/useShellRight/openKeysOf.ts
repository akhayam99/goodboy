import type { DockGridCell, DockGridSpec } from '@goodboy/ui';

type Params = {
  readonly dockGrid: Pick<DockGridSpec, 'columns' | 'bottom'>;
};

type CellParams = {
  readonly cell: DockGridCell;
};

const keysOfCell = ({ cell }: CellParams): ReadonlyArray<string> => [
  cell.key,
  ...(cell.tabs?.keys ?? []),
];

export const openKeysOf = ({ dockGrid }: Params): ReadonlyArray<string> => [
  ...new Set(
    [...dockGrid.columns.flat(), ...(dockGrid.bottom?.cells ?? [])].flatMap((cell) =>
      keysOfCell({ cell }),
    ),
  ),
];
