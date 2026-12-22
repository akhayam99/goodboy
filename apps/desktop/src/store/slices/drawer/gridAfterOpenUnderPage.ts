import type { DockFloatCell, DockFloatParams } from '@goodboy/ui';
import { DRAWER_KINDS } from './drawerKinds';
import { gridAfterDockMove } from './gridAfterDockMove';
import { gridAfterOpen } from './gridAfterOpen';
import { layoutOf } from './dockTabs/layoutOf';
import {
  TERMINAL_PANEL_KEYS,
  WORKSPACE_TOOL_KINDS,
  type DrawerGrid,
  type OpenDrawer,
} from './state';
import { terminalLayoutOf } from './terminalPanels/terminalLayoutOf';
import { terminalPanelsOf } from './terminalPanels/terminalPanelsOf';

type Floats = (params: DockFloatParams) => boolean;

type Params = {
  readonly grid: DrawerGrid;
  readonly entry: OpenDrawer;
  readonly floats?: Floats;
};

type GridParams = {
  readonly grid: DrawerGrid;
};

type KeyParams = GridParams & {
  readonly key: string;
};

const cellOf = ({ grid, key }: KeyParams): DockFloatCell | null => {
  const isTerminalPanel = TERMINAL_PANEL_KEYS.some((panelKey) => panelKey === key);
  const kind = isTerminalPanel
    ? 'terminal'
    : grid.columns.flat().find((panel) => panel.kind === key)?.kind;
  if (kind === undefined) {
    return null;
  }
  const row = DRAWER_KINDS[kind];
  const saved = Object.entries(grid.widths).find(([widthKey]) => widthKey === key)?.[1];
  return {
    key,
    sizing: row.sizing,
    rowMin: row.rowMin,
    ...(saved === undefined ? {} : { savedWidth: saved }),
  };
};

const columnsOf = ({ grid }: GridParams): DockFloatParams['columns'] => {
  const layout = layoutOf({
    columns: grid.columns,
    tabs: grid.tabs,
    bottom: grid.bottom?.keys,
    stage: grid.stage?.keys,
  });
  return terminalLayoutOf({
    columns: layout.columns.map((column) => column.map((panel) => panel.kind)),
    panels: terminalPanelsOf({ grid }),
    hidden: grid.stage?.keys,
  }).map((column) => column.flatMap((key) => cellOf({ grid, key }) ?? []));
};

export const gridAfterOpenUnderPage = ({ grid, entry, floats }: Params): DrawerGrid => {
  const opened = gridAfterOpen({ grid, entry });
  const kind = WORKSPACE_TOOL_KINDS.find((known) => known === entry.kind);
  const isOpen = grid.columns.some((column) => column.some((panel) => panel.kind === entry.kind));
  if (floats === undefined || kind === undefined || isOpen) {
    return opened;
  }
  if (DRAWER_KINDS[kind].place !== 'column' || !floats({ columns: columnsOf({ grid: opened }) })) {
    return opened;
  }
  return (
    gridAfterDockMove({
      before: opened,
      kind,
      target: { at: 'bottom', index: opened.bottom?.keys.length ?? 0 },
      unit: 'panel',
    }) ?? opened
  );
};
