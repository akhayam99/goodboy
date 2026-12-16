import type { TerminalPanelAt, TerminalPanelKey } from '../state';
import type { TerminalPanel } from './terminalPanelsOf';

type Columns = ReadonlyArray<ReadonlyArray<string>>;

type Params = {
  readonly columns: Columns;
  readonly panels: ReadonlyArray<TerminalPanel>;
  readonly hidden?: ReadonlyArray<string>;
};

type Placed = {
  readonly key: TerminalPanelKey;
  readonly at: TerminalPanelAt;
};

type FallbackParams = {
  readonly columns: Columns;
  readonly extras: ReadonlyArray<TerminalPanel>;
};

type InsertParams = {
  readonly column: ReadonlyArray<string>;
  readonly here: ReadonlyArray<Placed>;
};

type SortParams = {
  readonly placed: ReadonlyArray<Placed>;
};

const sortedOf = ({ placed }: SortParams): ReadonlyArray<Placed> =>
  [...placed].sort((a, b) =>
    a.at.column === b.at.column ? a.at.row - b.at.row : a.at.column - b.at.column,
  );

const placedOf = ({ columns, extras }: FallbackParams): ReadonlyArray<Placed> => {
  const home = columns.findIndex((column) => column.includes('terminal'));
  const homeRows = columns[home]?.length ?? 0;
  const below = extras.filter((panel) => panel.at === undefined && panel.side === 'down');
  const beside = extras.filter((panel) => panel.at === undefined && panel.side !== 'down');
  const stored = extras.flatMap((panel) =>
    panel.at === undefined ? [] : [{ key: panel.key, at: panel.at }],
  );
  if (home < 0) {
    return [
      ...stored,
      ...[...below, ...beside].map((panel, index) => ({
        key: panel.key,
        at: { column: columns.length + index, row: 0, isAlone: true },
      })),
    ];
  }
  return [
    ...stored,
    ...below.map((panel, index) => ({
      key: panel.key,
      at: { column: home, row: homeRows + index, isAlone: false },
    })),
    ...beside.map((panel, index) => ({
      key: panel.key,
      at: { column: home + 1 + index, row: 0, isAlone: true },
    })),
  ];
};

const columnWithPanelsOf = ({ column, here }: InsertParams): ReadonlyArray<string> =>
  sortedOf({ placed: here }).reduce<ReadonlyArray<string>>((keys, placed) => {
    const at = Math.min(placed.at.row, keys.length);
    return [...keys.slice(0, at), placed.key, ...keys.slice(at)];
  }, column);

export const terminalLayoutOf = ({ columns, panels, hidden = [] }: Params): Columns => {
  const extras = panels.filter((panel) => panel.key !== 'terminal' && !hidden.includes(panel.key));
  if (extras.length === 0) {
    return columns;
  }
  const out: Array<ReadonlyArray<string>> = [];
  let rest = sortedOf({ placed: placedOf({ columns, extras }) });
  let next = 0;
  for (let index = 0; next < columns.length || rest.length > 0; index += 1) {
    const base = columns[next];
    if (base === undefined) {
      const groups = [...new Set(rest.map((placed) => placed.at.column))];
      groups.forEach((group) => {
        out.push(
          columnWithPanelsOf({
            column: [],
            here: rest.filter((placed) => placed.at.column === group),
          }),
        );
      });
      return out;
    }
    const here = rest.filter((placed) => placed.at.column === index);
    rest = rest.filter((placed) => placed.at.column !== index);
    if (here.some((placed) => placed.at.isAlone)) {
      out.push(columnWithPanelsOf({ column: [], here }));
      continue;
    }
    out.push(columnWithPanelsOf({ column: base, here }));
    next += 1;
  }
  return out;
};
