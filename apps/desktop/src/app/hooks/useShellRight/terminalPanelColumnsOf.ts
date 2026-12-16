import type { DockGridCell } from '@goodboy/ui';
import type { TerminalPanel } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { terminalLayoutOf } from '../../../store/slices/drawer/terminalPanels/terminalLayoutOf';

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockGridCell>>;
  readonly panels: ReadonlyArray<TerminalPanel>;
  readonly hidden: ReadonlyArray<string>;
  readonly cellOf: (params: CellParams) => DockGridCell;
};

type CellParams = {
  readonly key: TerminalPanel['key'];
};

export const terminalPanelColumnsOf = ({
  columns,
  panels,
  hidden,
  cellOf,
}: Params): ReadonlyArray<ReadonlyArray<DockGridCell>> => {
  if (!panels.some((panel) => panel.key !== 'terminal' && !hidden.includes(panel.key))) {
    return columns;
  }
  const cells = new Map(columns.flat().map((cell) => [cell.key, cell] as const));
  const extras = new Map<string, DockGridCell>(
    panels.flatMap((panel) =>
      panel.key === 'terminal' ? [] : [[panel.key, cellOf({ key: panel.key })] as const],
    ),
  );
  return terminalLayoutOf({
    columns: columns.map((column) => column.map((cell) => cell.key)),
    panels,
    hidden,
  }).map((column) => column.flatMap((key) => cells.get(key) ?? extras.get(key) ?? []));
};
