import {
  dropBandPxOf,
  paneMinWidthOf,
  type DockStageSpot,
  type PaneCellBox,
  type PaneLanding,
  type PaneNode,
  type PaneRect,
  type PaneSide,
} from '@goodboy/ui';
import { PANE_ROOT_ID } from '@goodboy/ui/pane-grid';
import { dropEdgeBarOf } from '@goodboy/ui/drop-marks';
import { stageGuestRoomsOf } from './stageGuestRoomsOf';
import { stageSideNameOf } from './stageSideNameOf';

type SideParams = {
  readonly side: PaneSide;
};

type TreeParams = {
  readonly tree: PaneNode;
};

type Params = {
  readonly toolKey: string;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly stage: PaneRect;
  readonly soloName: string | null;
  readonly nextOf: (params: SideParams) => PaneNode | null;
  readonly landedOf: (params: TreeParams) => ReadonlyArray<PaneLanding>;
};

type HitParams = SideParams & Pick<Params, 'stage' | 'soloName'>;

const ROOT_SIDES: ReadonlyArray<PaneSide> = ['left', 'top'];

const STRIP_PX = 32;
const END_PX = 24;

const rootHitOf = ({ side, stage, soloName }: HitParams): PaneRect => {
  const isAlone = soloName !== null;
  return side === 'left'
    ? {
        x: stage.x,
        y: stage.y,
        width: isAlone ? dropBandPxOf({ size: stage.width }) : STRIP_PX,
        height: Math.max(END_PX, stage.height - END_PX),
      }
    : {
        x: stage.x,
        y: stage.y,
        width: stage.width,
        height: isAlone ? dropBandPxOf({ size: stage.height }) : STRIP_PX,
      };
};

export const stageRootSpotsOf = ({
  toolKey,
  cells,
  stage,
  soloName,
  nextOf,
  landedOf,
}: Params): ReadonlyArray<DockStageSpot> =>
  ROOT_SIDES.flatMap((side): ReadonlyArray<DockStageSpot> => {
    const next = nextOf({ side });
    const landed = next === null ? [] : landedOf({ tree: next });
    const placed = landed.find((entry) => entry.id === toolKey)?.rect;
    if (next === null || placed === undefined) {
      return [];
    }
    return [
      {
        id: `${PANE_ROOT_ID}:${side}`,
        anchorId: PANE_ROOT_ID,
        side,
        hit: rootHitOf({ side, stage, soloName }),
        bar: dropEdgeBarOf({ bounds: stage, side }),
        landing: placed,
        label: stageSideNameOf({ side, title: soloName ?? 'the whole page' }),
        isGutter: false,
        rooms: stageGuestRoomsOf({ cells, landed }),
        pageMinWidth: paneMinWidthOf({ tree: next }),
      },
    ];
  });
