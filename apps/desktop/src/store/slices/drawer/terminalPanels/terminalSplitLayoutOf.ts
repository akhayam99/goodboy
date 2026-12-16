import { dockLayoutAfterMove } from '@goodboy/ui';
import { layoutOf } from '../dockTabs/layoutOf';
import { tabGroupsOf } from '../dockTabs/tabGroupsOf';
import type { DrawerGrid, TerminalPanelKey, TerminalPanelSide } from '../state';
import { terminalLayoutOf } from './terminalLayoutOf';
import type { TerminalPanel } from './terminalPanelsOf';

type Params = {
  readonly grid: DrawerGrid;
  readonly panels: ReadonlyArray<TerminalPanel>;
  readonly from: TerminalPanelKey;
  readonly next: TerminalPanelKey;
  readonly side: TerminalPanelSide;
};

export const terminalSplitLayoutOf = ({
  grid,
  panels,
  from,
  next,
  side,
}: Params): ReadonlyArray<ReadonlyArray<string>> | null => {
  const bottom = grid.bottom?.keys ?? [];
  const layout = layoutOf({
    columns: grid.columns,
    tabs: grid.tabs,
    bottom,
    stage: grid.stage?.keys,
  });
  const moved = dockLayoutAfterMove({
    columns: terminalLayoutOf({
      columns: layout.columns.map((column) => column.map((panel) => panel.kind)),
      panels: panels.filter((panel) => panel.key !== next),
      hidden: grid.stage?.keys,
    }),
    groups: tabGroupsOf({ tabs: grid.tabs }),
    bottom,
    key: next,
    unit: 'cell',
    target:
      side === 'right' ? { at: 'beside', key: from, side: 'after' } : { at: 'below', key: from },
    isIncoming: true,
  });
  return moved === null ? null : moved.columns;
};
