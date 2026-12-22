import type { CanDropParams, DockDropZone } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import { dockGhostOf, type DockGhost } from './dockGhostOf';
import { dockIsMerge } from './dockIsMerge';
import { dockLiveFramesOf } from './dockLiveFramesOf';
import { dockPaneRectOf } from './dockPaneRectOf';
import type { DockPress } from './dockPressOf';

type Params = {
  readonly press: DockPress | null;
  readonly zone: DockDropZone | null;
  readonly isSwap: boolean;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
  readonly grid: HTMLDivElement | null;
  readonly root?: HTMLElement | null;
};

export const dockZoneGhostOf = ({
  press,
  zone,
  isSwap,
  boxesOf,
  grid,
  root = null,
}: Params): DockGhost | null => {
  if (zone === null || press === null) {
    return null;
  }
  if (zone.slot !== null) {
    return { rect: zone.slot };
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
  });
  const target = dockIsMerge({ zone, isSwap }) ? dockPaneRectOf({ grid, key: zone.paneKey }) : null;
  const frames = dockLiveFramesOf({ root, layout, key: press.key });
  const live = frames.length === 0 ? ghost : { ...ghost, frames };
  return target === null ? live : { ...live, rect: target };
};
