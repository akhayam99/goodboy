import type { CanDropParams, DockDropZone, DockRect } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import { dockFootPlacesOf } from './dockFootPlacesOf';
import { dockGhostOf, type DockGhost } from './dockGhostOf';
import { dockIsMerge } from './dockIsMerge';
import { dockLiveFramesOf } from './dockLiveFramesOf';
import { dockPaneRectOf } from './dockPaneRectOf';
import type { DockPress } from './dockPressOf';

const NO_KEYS: ReadonlyArray<string> = [];

type FootParams = {
  readonly press: DockPress;
  readonly bottom: ReadonlyArray<string>;
  readonly zone: DockDropZone;
  readonly slot: DockRect;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
  readonly root: HTMLElement | null;
};

type BodyParams = {
  readonly root: HTMLElement | null;
  readonly key: string;
};

const hasLiftedBody = ({ root, key }: BodyParams): boolean => {
  const lifted = root?.querySelector<HTMLElement>('[data-dock-lifted]') ?? null;
  return (
    lifted !== null && (lifted.dataset.dockPane === key || lifted.dataset.dockBottomPane === key)
  );
};

const footGhostOf = ({ press, bottom, zone, slot, boxesOf, root }: FootParams): DockGhost => {
  const moved = press.dock === null ? null : boxesOf(zone.layout);
  const kept =
    press.dock === null || moved === null
      ? []
      : (dockGhostOf({
          boxes: moved,
          dock: press.dock,
          key: press.key,
          groups: zone.layout.groups,
        }).places ?? []);
  const foot = dockFootPlacesOf({
    key: press.key,
    bottomNow: bottom,
    bottomAfter: zone.layout.bottom ?? [],
    panes: press.panes,
    slot,
  });
  const frames = dockLiveFramesOf({ root, layout: zone.layout, key: press.key });
  return {
    rect: slot,
    places: [...kept.filter((place) => !foot.some((cell) => cell.key === place.key)), ...foot],
    hasBody: hasLiftedBody({ root, key: press.key }),
    ...(frames.length > 0 && { frames }),
  };
};

type Params = {
  readonly press: DockPress | null;
  readonly zone: DockDropZone | null;
  readonly isSwap: boolean;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
  readonly grid: HTMLDivElement | null;
  readonly root?: HTMLElement | null;
  readonly bottom?: ReadonlyArray<string>;
};

export const dockZoneGhostOf = ({
  press,
  zone,
  isSwap,
  boxesOf,
  grid,
  root = null,
  bottom = NO_KEYS,
}: Params): DockGhost | null => {
  if (zone === null || press === null) {
    return null;
  }
  if (zone.slot !== null) {
    return zone.scope === 'foot'
      ? footGhostOf({ press, bottom, zone, slot: zone.slot, boxesOf, root })
      : { rect: zone.slot };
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
