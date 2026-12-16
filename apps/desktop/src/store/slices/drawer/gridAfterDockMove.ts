import { dockLayoutAfterMove, type DockMoveTarget, type DockMoveUnit } from '@goodboy/ui';
import { gridWithLayout } from './dockTabs/gridWithLayout';
import { layoutOf } from './dockTabs/layoutOf';
import { tabGroupsOf } from './dockTabs/tabGroupsOf';
import type { DrawerGrid, TerminalPanelKey, WorkspaceToolKind } from './state';
import { gridWithTerminalPanels } from './terminalPanels/gridWithTerminalPanels';
import { terminalLayoutOf } from './terminalPanels/terminalLayoutOf';
import { terminalPanelsAfterLayout } from './terminalPanels/terminalPanelsAfterLayout';
import { terminalPanelsOf } from './terminalPanels/terminalPanelsOf';

type GridParams = {
  readonly before: DrawerGrid;
  readonly kind: WorkspaceToolKind | TerminalPanelKey;
  readonly target: DockMoveTarget;
  readonly unit: DockMoveUnit;
};

const focusedToolOf = ({ kind }: Pick<GridParams, 'kind'>): WorkspaceToolKind =>
  kind === 'terminal:2' || kind === 'terminal:3' ? 'terminal' : kind;

export const gridAfterDockMove = ({
  before,
  kind,
  target,
  unit,
}: GridParams): DrawerGrid | null => {
  const bottom = before.bottom?.keys ?? [];
  const layout = layoutOf({
    columns: before.columns,
    tabs: before.tabs,
    bottom,
    stage: before.stage?.keys,
  });
  const panels = terminalPanelsOf({ grid: before });
  const extras = new Set<string>(
    panels.flatMap((panel) => (panel.key === 'terminal' ? [] : [panel.key])),
  );
  const moved = dockLayoutAfterMove({
    columns: terminalLayoutOf({
      columns: layout.columns.map((column) => column.map((panel) => panel.kind)),
      panels,
      hidden: before.stage?.keys,
    }),
    groups: tabGroupsOf({ tabs: before.tabs }),
    bottom,
    key: kind,
    unit,
    target,
  });
  const isPinned =
    moved !== null &&
    ((moved.bottom ?? []).some((key) => extras.has(key)) ||
      Object.entries(moved.groups).some(
        ([lead, keys]) => keys.length > 1 && [lead, ...keys].some((key) => extras.has(key)),
      ));
  if (moved === null || isPinned) {
    return null;
  }
  const split = terminalPanelsAfterLayout({ layout: moved.columns, panels });
  const focused = focusedToolOf({ kind });
  return {
    ...gridWithTerminalPanels({
      grid: gridWithLayout({
        grid: before,
        layout: { ...moved, columns: split.columns },
        active: focused,
      }),
      panels: split.panels,
    }),
    focus: { at: 'tool', kind: focused },
  };
};
