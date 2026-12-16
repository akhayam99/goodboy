import type { DockGridCell } from '@goodboy/ui';
import type { TerminalPanel } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockGridCell>>;
  readonly panels: ReadonlyArray<TerminalPanel>;
  readonly cellOf: (params: CellParams) => DockGridCell;
};

type CellParams = {
  readonly key: TerminalPanel['key'];
};

export const terminalPanelColumnsOf = ({
  columns,
  panels,
  cellOf,
}: Params): ReadonlyArray<ReadonlyArray<DockGridCell>> => {
  const home = columns.findIndex((column) => column.some((cell) => cell.key === 'terminal'));
  const extras = panels.filter((panel) => panel.key !== 'terminal');
  if (home < 0 || extras.length === 0) {
    return columns;
  }
  const below = extras.filter((panel) => panel.side === 'down');
  const beside = extras.filter((panel) => panel.side !== 'down');
  return [
    ...columns.slice(0, home),
    [...(columns[home] ?? []), ...below.map((panel) => cellOf({ key: panel.key }))],
    ...beside.map((panel) => [cellOf({ key: panel.key })]),
    ...columns.slice(home + 1),
  ];
};
