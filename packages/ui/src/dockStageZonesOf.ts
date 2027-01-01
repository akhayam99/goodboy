import type { DockDropZone, DockZonePlacement } from './dockDropZonesOf';
import type { DockLayout } from './dockLayoutAfterMove';
import type { DockStageSpot } from './dockStageSpot';
import { PANE_ROOT_ID } from './pane/paneRootId';
import type { PaneSide } from './pane/paneTree';

type Params = {
  readonly spots: ReadonlyArray<DockStageSpot>;
  readonly layout: DockLayout;
};

const PLACEMENTS = {
  left: 'left',
  right: 'right',
  top: 'above',
  bottom: 'below',
} as const satisfies Record<PaneSide, DockZonePlacement>;

const LAYER_GUTTER = 5;
const LAYER_EDGE = 4;
const LAYER_CELL = 1;

type SpotParams = {
  readonly spot: DockStageSpot;
};

const layerOf = ({ spot }: SpotParams): number => {
  if (spot.isGutter) {
    return LAYER_GUTTER;
  }
  return spot.anchorId === PANE_ROOT_ID ? LAYER_EDGE : LAYER_CELL;
};

export const dockStageZonesOf = ({ spots, layout }: Params): ReadonlyArray<DockDropZone> =>
  spots.map((spot) => ({
    id: `stage:${spot.id}`,
    target: {
      at: 'stage',
      anchorId: spot.anchorId,
      side: spot.side,
      ...(spot.room !== undefined && { room: spot.room }),
    },
    paneKey: null,
    placement: PLACEMENTS[spot.side],
    scope: 'stage',
    layer: layerOf({ spot }),
    rect: spot.hit,
    slot: spot.landing,
    label: spot.label,
    bar: spot.bar,
    ...(spot.rooms === undefined ? {} : { rooms: spot.rooms }),
    ...(spot.pageMinWidth === undefined ? {} : { pageMinWidth: spot.pageMinWidth }),
    layout,
    swap: null,
  }));
