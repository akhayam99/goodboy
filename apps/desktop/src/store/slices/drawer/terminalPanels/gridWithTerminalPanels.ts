import type { DrawerGrid } from '../state';
import type { TerminalPanel } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly panels: ReadonlyArray<TerminalPanel>;
};

export const gridWithTerminalPanels = ({ grid, panels }: Params): DrawerGrid => {
  const { terminals, ...rest } = grid;
  const isPlain = panels.length <= 1 && (panels[0]?.shells.length ?? 0) === 0;
  if (isPlain) {
    return terminals === undefined ? grid : rest;
  }
  return {
    ...rest,
    terminals: Object.fromEntries(
      panels.map((panel) => [
        panel.key,
        {
          shells: panel.shells,
          side: panel.side,
          ...(panel.at === undefined ? {} : { at: panel.at }),
        },
      ]),
    ),
  };
};
