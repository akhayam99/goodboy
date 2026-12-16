import { DOCK_BOTTOM_CAP, DOCK_BOTTOM_HEIGHT_PX } from './dockGridCap';
import {
  dockZoneOf,
  type DockDropZone,
  type DockRect,
  type DockZoneCandidate,
  type DockZoneShared,
} from './dockDropZonesOf';
import { dockFootHeightOf } from './dockFootHeightOf';
import { SHELL_GUTTER_PX } from './frameGeometry';

export type DockFootCell = {
  readonly key: string;
  readonly rect: DockRect;
};

export type DockFoot = {
  readonly page: DockRect;
  readonly region: DockRect | null;
  readonly cells: ReadonlyArray<DockFootCell>;
  readonly height: number;
  readonly stageCells: number;
};

type Params = {
  readonly shared: DockZoneShared;
  readonly foot: DockFoot;
  readonly hasDock: boolean;
};

type BandParams = {
  readonly foot: DockFoot;
};

const LAYER_FOOT = 0;
const LAYER_DOCK_NEW = 3;

const DOCK_NEW_EDGE_PX = 140;
const DOCK_NEW_SLOT_SHARE = 0.34;

const BAND_SHARE = 0.3;
const BAND_FLOOR_PX = 96;
const BAND_CEILING_PX = 320;
const STRIP_PX = 32;

export const dockFootBandOf = ({ foot }: BandParams): DockRect => {
  const { page } = foot;
  const height =
    foot.stageCells > 1
      ? STRIP_PX
      : Math.min(BAND_CEILING_PX, Math.max(BAND_FLOOR_PX, page.height * BAND_SHARE));
  return { x: page.x, y: page.y + page.height - height, width: page.width, height };
};

export const dockFootLandingOf = ({ foot }: BandParams): DockRect => {
  const { page } = foot;
  const height = dockFootHeightOf({ value: foot.height, room: page.height });
  return { x: page.x, y: page.y + page.height - height, width: page.width, height };
};

const FOOT_BAR_PX = 3;
const FOOT_BAR_INSET_PX = 12;
const FOOT_BAR_EDGE_PX = 4;

export const dockFootBarOf = ({ foot }: BandParams): DockRect | null => {
  const { page } = foot;
  const width = page.width - FOOT_BAR_INSET_PX * 2;
  if (foot.stageCells < 2 || width <= 0) {
    return null;
  }
  return {
    x: page.x + FOOT_BAR_INSET_PX,
    y: page.y + page.height - FOOT_BAR_EDGE_PX - FOOT_BAR_PX,
    width,
    height: FOOT_BAR_PX,
  };
};

const isRoomy = ({ foot }: BandParams): boolean =>
  foot.page.height >= DOCK_BOTTOM_HEIGHT_PX.pageMin + DOCK_BOTTOM_HEIGHT_PX.min + SHELL_GUTTER_PX;

type HalfParams = {
  readonly region: DockRect;
  readonly side: 'start' | 'end';
};

const halfOf = ({ region, side }: HalfParams): DockRect => {
  const width = region.width / 2;
  return {
    x: side === 'start' ? region.x : region.x + width,
    y: region.y,
    width,
    height: region.height,
  };
};

type ReachParams = {
  readonly rect: DockRect;
};

const reachedOf = ({ rect }: ReachParams): DockRect => ({
  x: rect.x,
  y: rect.y - SHELL_GUTTER_PX,
  width: rect.width,
  height: rect.height + SHELL_GUTTER_PX,
});

const dockNewOf = ({ foot }: BandParams): DockZoneCandidate => {
  const { page } = foot;
  const edge = Math.min(DOCK_NEW_EDGE_PX, page.width / 4);
  const slot = Math.min(page.width / 2, Math.max(edge, page.width * DOCK_NEW_SLOT_SHARE));
  return {
    id: 'dock-new',
    target: { at: 'page' },
    paneKey: null,
    placement: 'right',
    scope: 'dock',
    layer: LAYER_DOCK_NEW,
    rect: { x: page.x + page.width - edge, y: page.y, width: edge, height: page.height },
    slot: { x: page.x + page.width - slot, y: page.y, width: slot, height: page.height },
  };
};

export const dockFootZonesOf = ({ shared, foot, hasDock }: Params): ReadonlyArray<DockDropZone> => {
  const { dragKey, bottom = [], isIncoming = false } = shared;
  const isFromBottom = bottom.includes(dragKey);
  const others = foot.cells.filter((cell) => cell.key !== dragKey);
  const candidates: ReadonlyArray<DockZoneCandidate> = (() => {
    if (!isFromBottom && bottom.length >= DOCK_BOTTOM_CAP) {
      return others.map((cell) => ({
        id: `foot-swap:${cell.key}`,
        target: { at: 'swap', key: cell.key },
        paneKey: cell.key,
        placement: 'bottom',
        scope: 'foot',
        layer: LAYER_FOOT,
        rect: cell.rect,
        slot: cell.rect,
      }));
    }
    const region = foot.region;
    if (others.length === 0) {
      if (region !== null || !isRoomy({ foot })) {
        return [];
      }
      return [
        {
          id: 'foot:0',
          target: { at: 'bottom', index: 0 },
          paneKey: null,
          placement: 'bottom',
          scope: 'foot',
          layer: LAYER_FOOT,
          rect: dockFootBandOf({ foot }),
          slot: dockFootLandingOf({ foot }),
          bar: dockFootBarOf({ foot }),
        },
      ];
    }
    if (region === null) {
      return [];
    }
    return (['start', 'end'] as const).map((side, index) => {
      const half = halfOf({ region, side });
      return {
        id: `foot:${index}`,
        target: { at: 'bottom', index },
        paneKey: null,
        placement: 'bottom',
        scope: 'foot',
        layer: LAYER_FOOT,
        rect: reachedOf({ rect: half }),
        slot: half,
      };
    });
  })();
  const withDock =
    hasDock || (!isFromBottom && !isIncoming) ? candidates : [...candidates, dockNewOf({ foot })];
  return withDock
    .map((candidate) => dockZoneOf({ shared, candidate }))
    .filter((zone): zone is DockDropZone => zone !== null);
};
