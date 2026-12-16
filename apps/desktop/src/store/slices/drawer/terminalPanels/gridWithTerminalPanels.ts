import type { DrawerGrid } from '../state';
import { stageOf } from '../dockStage/stageOf';
import type { TerminalPanel } from './terminalPanelsOf';
import { isExtraTerminalPanelKey } from './isExtraTerminalPanelKey';

type Params = {
  readonly grid: DrawerGrid;
  readonly panels: ReadonlyArray<TerminalPanel>;
};

const gridWithLiveStage = ({ grid, panels }: Params): DrawerGrid => {
  const staged = grid.stage?.keys ?? [];
  const kept = staged.filter(
    (key) => !isExtraTerminalPanelKey({ key }) || panels.some((panel) => panel.key === key),
  );
  if (kept.length === staged.length) {
    return grid;
  }
  const { stage, ...rest } = grid;
  void stage;
  return { ...rest, ...stageOf({ keys: kept }) };
};

export const gridWithTerminalPanels = ({ grid, panels }: Params): DrawerGrid => {
  const { terminals, ...rest } = grid;
  const isPlain = panels.length <= 1 && (panels[0]?.shells.length ?? 0) === 0;
  if (isPlain) {
    return gridWithLiveStage({ grid: terminals === undefined ? grid : rest, panels });
  }
  return gridWithLiveStage({
    grid: {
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
    },
    panels,
  });
};
