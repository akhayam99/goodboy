import { DOCK_FOCUS_DETAIL, DOCK_FOCUS_PAGE } from '@goodboy/ui';
import { stagePanelOf } from './dockStage/stagePanelOf';
import type { ShellPanels } from './shellPanelsOf';
import type { DrawerGrid } from './state';
import { terminalPanelsOf } from './terminalPanels/terminalPanelsOf';

type Params = {
  readonly panels: ShellPanels;
  readonly grid: DrawerGrid;
};

export const panelFocusRingOf = ({ panels, grid }: Params): ReadonlyArray<string> => {
  const staged = (grid.stage?.keys ?? []).filter(
    (key) => stagePanelOf({ grid, key }) !== undefined,
  );
  const extras = terminalPanelsOf({ grid }).flatMap((panel) =>
    panel.key === 'terminal' || staged.includes(panel.key) ? [] : [panel.key],
  );
  return [
    ...new Set([
      DOCK_FOCUS_PAGE,
      ...staged,
      ...(panels.detail === null ? [] : [DOCK_FOCUS_DETAIL]),
      ...panels.tools.flatMap((column) =>
        column.flatMap((panel) =>
          panel.kind === 'terminal' ? ['terminal', ...extras] : [panel.kind],
        ),
      ),
    ]),
  ];
};
