import type { CanDropParams, DockDropZone } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import { dockFoldedOf, dockGhostOf, type DockGhost } from './dockGhostOf';
import { dockIsMerge } from './dockIsMerge';
import type { DockGroups } from './dockLayoutAfterMove';
import { dockPaneRectOf } from './dockPaneRectOf';
import type { DockPress } from './dockPressOf';

type Params = {
  readonly press: DockPress | null;
  readonly zone: DockDropZone | null;
  readonly isSwap: boolean;
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly groups: DockGroups;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
  readonly grid: HTMLDivElement | null;
};

export const dockZoneGhostOf = ({
  press,
  zone,
  isSwap,
  boxes,
  groups,
  boxesOf,
  grid,
}: Params): DockGhost | null => {
  if (zone === null || press === null) {
    return null;
  }
  if (zone.slot !== null) {
    return { rect: zone.slot, folds: [] };
  }
  if (press.dock === null) {
    return null;
  }
  const layout = isSwap && zone.swap !== null ? zone.swap : zone.layout;
  const moved = boxesOf(layout);
  if (moved === null) {
    return null;
  }
  const ghost = dockGhostOf({
    boxes: moved,
    dock: press.dock,
    key: press.key,
    groups: layout.groups,
    was: dockFoldedOf({ boxes, groups }),
  });
  const target = dockIsMerge({ zone, isSwap }) ? dockPaneRectOf({ grid, key: zone.paneKey }) : null;
  return target === null ? ghost : { ...ghost, rect: target };
};
