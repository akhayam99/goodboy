import type { CanDropParams, DockDropZone, DockRect } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import { dockFootPlacesOf } from './dockFootPlacesOf';
import { dockGhostOf, type DockGhost } from './dockGhostOf';
import { dockIsMerge } from './dockIsMerge';
import { dockLiveOf, type DockFootHeights } from './dockLiveFramesOf';
import { dockPaneRectOf } from './dockPaneRectOf';
import type { DockPress } from './dockPressOf';
import { dockStageGhostOf } from './dockStageGhostOf';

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

type HeightsParams = {
  readonly press: DockPress;
  readonly bottom: ReadonlyArray<string>;
  readonly zone: DockDropZone;
};

const footHeightsOf = ({ press, bottom, zone }: HeightsParams): DockFootHeights | undefined => {
  if (zone.layout.bottom === undefined) {
    return undefined;
  }
  const cells = press.panes.filter((pane) => bottom.includes(pane.key));
  const now = cells.length === 0 ? 0 : Math.max(...cells.map((pane) => pane.rect.height));
  const opened = now > 0 ? now : (zone.slot?.height ?? 0);
  return { now, after: zone.layout.bottom.length === 0 ? 0 : opened };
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
  const live = dockLiveOf({
    root,
    layout: zone.layout,
    key: press.key,
    foot: footHeightsOf({ press, bottom, zone }),
  });
  const foot = dockFootPlacesOf({
    key: press.key,
    bottomNow: bottom,
    bottomAfter: zone.layout.bottom ?? [],
    panes: press.panes,
    slot,
    page: live.page,
  });
  const { frames } = live;
  return {
    rect: slot,
    places: [...kept.filter((place) => !foot.some((cell) => cell.key === place.key)), ...foot],
    hasBody: hasLiftedBody({ root, key: press.key }),
    ...(frames.length > 0 && { frames }),
  };
};

type NewDockParams = {
  readonly press: DockPress;
  readonly bottom: ReadonlyArray<string>;
  readonly zone: DockDropZone;
  readonly slot: DockRect;
  readonly root: HTMLElement | null;
};

const newDockGhostOf = ({ press, bottom, zone, slot, root }: NewDockParams): DockGhost => {
  const live = dockLiveOf({
    root,
    layout: zone.layout,
    key: press.key,
    foot: footHeightsOf({ press, bottom, zone }),
  });
  const rect = live.dock ?? slot;
  return {
    rect,
    ...(live.dock !== null && { places: [{ key: press.key, rect }] }),
    hasBody: hasLiftedBody({ root, key: press.key }),
    ...(live.frames.length > 0 && { frames: live.frames }),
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
    if (zone.scope === 'foot') {
      return footGhostOf({ press, bottom, zone, slot: zone.slot, boxesOf, root });
    }
    return zone.scope === 'stage'
      ? dockStageGhostOf({
          root,
          key: press.key,
          slot: zone.slot,
          pageMinWidth: zone.pageMinWidth,
          hasBody: hasLiftedBody({ root, key: press.key }),
        })
      : newDockGhostOf({ press, bottom, zone, slot: zone.slot, root });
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
  const frames = dockLiveOf({
    root,
    layout,
    key: press.key,
    foot: footHeightsOf({ press, bottom, zone }),
  }).frames;
  const live = frames.length === 0 ? ghost : { ...ghost, frames };
  return target === null ? live : { ...live, rect: target };
};
