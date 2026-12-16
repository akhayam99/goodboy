import type { TerminalPanel } from './terminalPanelsOf';

type Columns = ReadonlyArray<ReadonlyArray<string>>;

type Params = {
  readonly layout: Columns;
  readonly panels: ReadonlyArray<TerminalPanel>;
};

type Split = {
  readonly columns: Columns;
  readonly panels: ReadonlyArray<TerminalPanel>;
};

export const terminalPanelsAfterLayout = ({ layout, panels }: Params): Split => {
  const extras = new Set<string>(
    panels.flatMap((panel) => (panel.key === 'terminal' ? [] : [panel.key])),
  );
  return {
    columns: layout
      .map((column) => column.filter((key) => !extras.has(key)))
      .filter((column) => column.length > 0),
    panels: panels.map((panel) => {
      const column = layout.findIndex((keys) => keys.includes(panel.key));
      const keys = layout[column];
      if (panel.key === 'terminal' || keys === undefined) {
        return panel;
      }
      return {
        ...panel,
        at: {
          column,
          row: keys.indexOf(panel.key),
          isAlone: keys.every((key) => extras.has(key)),
        },
      };
    }),
  };
};
