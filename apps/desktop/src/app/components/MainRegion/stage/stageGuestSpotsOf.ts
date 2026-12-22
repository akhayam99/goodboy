import {
  dropBandPxOf,
  paneLeavesOf,
  paneMarksOf,
  paneMinWidthOf,
  paneRectsOf,
  type DockStageSpot,
  type PaneCellBox,
  type PaneDropRequest,
  type PaneJudgement,
  type PaneLanding,
  type PaneNode,
  type PaneRect,
} from '@goodboy/ui';
import type { StageFitHints } from '../../../../store/slices/shellStage/stageFitHintsOf';
import { stageToolTreeOf } from '../../../../store/slices/shellStage/stageToolTreeOf';
import { treesAreEqual } from '../../../../store/slices/shellStage/treesAreEqual';
import { stageGuestRoomsOf } from './stageGuestRoomsOf';

type NameParams = {
  readonly id: string;
};

type WidthParams = {
  readonly tree: PaneNode;
};

type Params = {
  readonly tree: PaneNode | null;
  readonly key: string;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly stage: PaneRect;
  readonly hints: StageFitHints;
  readonly nameOf: (params: NameParams) => string;
  readonly widthOf?: (params: WidthParams) => number;
};

type RequestParams = PaneDropRequest;

type ZoneParams = Pick<PaneDropRequest, 'zone'>;

type CellParams = {
  readonly cell: PaneCellBox;
};

type FootParams = CellParams & {
  readonly stage: PaneRect;
};

const LEFT_STRIP_PX = 32;
const END_PX = 24;
const FOOT_STRIP_PX = 32;
const FOOT_BAR_PX = 3;
const FOOT_INSET_PX = 12;
const SAME_PX = 1;

const footHitOf = ({ cell, stage }: FootParams): PaneRect => {
  const { rect } = cell;
  const band = dropBandPxOf({ size: rect.height });
  const isAtStageFoot = Math.abs(rect.y + rect.height - (stage.y + stage.height)) <= SAME_PX;
  const height = Math.max(END_PX, band - (isAtStageFoot ? FOOT_STRIP_PX : 0));
  return { x: rect.x, y: rect.y + rect.height - band, width: rect.width, height };
};

const footBarOf = ({ cell }: CellParams): PaneRect => ({
  x: cell.rect.x + FOOT_INSET_PX,
  y: cell.rect.y + cell.rect.height - FOOT_INSET_PX - FOOT_BAR_PX,
  width: Math.max(0, cell.rect.width - FOOT_INSET_PX * 2),
  height: FOOT_BAR_PX,
});

export const stageGuestSpotsOf = ({
  tree,
  key,
  cells,
  stage,
  hints,
  nameOf,
  widthOf,
}: Params): ReadonlyArray<DockStageSpot> => {
  if (tree === null || paneLeavesOf({ tree }).length < 2) {
    return [];
  }
  const room = { width: stage.width, height: stage.height };
  const nextOf = ({ zone }: ZoneParams) =>
    zone.kind === 'edge'
      ? stageToolTreeOf({ tree, key, anchorId: zone.anchorId, side: zone.side, room, hints })
      : null;
  const judge = ({ zone }: RequestParams): PaneJudgement => {
    const next = nextOf({ zone });
    if (next === null || next.tree === null) {
      return { isAllowed: false, sentence: next?.sentence ?? '' };
    }
    return treesAreEqual({ first: tree, second: next.tree })
      ? { isAllowed: false, sentence: '' }
      : { isAllowed: true, label: '' };
  };
  const landing = ({ zone }: RequestParams): ReadonlyArray<PaneLanding> | null => {
    const next = nextOf({ zone });
    if (next === null || next.tree === null) {
      return null;
    }
    const width = widthOf === undefined ? stage.width : widthOf({ tree: next.tree });
    return paneRectsOf({ tree: next.tree, width, height: stage.height }).map(
      ({ id, x, y, width, height }) => ({
        id,
        rect: { x: x + stage.x, y: y + stage.y, width, height },
      }),
    );
  };
  const others = cells.filter((cell) => cell.id !== key);
  const { marks, seams } = paneMarksOf({ cells: others, id: key, judge, landing });
  return marks.flatMap((mark): ReadonlyArray<DockStageSpot> => {
    const { zone } = mark;
    if (zone.kind !== 'edge' || mark.bar === null) {
      return [];
    }
    const landed = landing({ id: key, zone }) ?? [];
    const next = nextOf({ zone })?.tree ?? null;
    const placed = landed.find((entry) => entry.id === key)?.rect;
    if (placed === undefined) {
      return [];
    }
    const base = {
      id: mark.id,
      anchorId: zone.anchorId,
      side: zone.side,
      landing: placed,
      rooms: stageGuestRoomsOf({ cells: others, landed }),
      ...(next === null ? {} : { pageMinWidth: paneMinWidthOf({ tree: next }) }),
    };
    const seam = mark.isSeam ? seams.find((candidate) => candidate.zone === zone) : undefined;
    if (seam !== undefined) {
      const twin = nameOf({ id: seam.twin.anchorId });
      return [
        {
          ...base,
          hit: seam.hit,
          bar: mark.bar,
          label: `Between ${nameOf({ id: zone.anchorId })} and ${twin}`,
          isGutter: true,
        },
      ];
    }
    const cell = others.find((candidate) => candidate.id === zone.anchorId);
    if (cell === undefined) {
      return [];
    }
    if (zone.side === 'bottom') {
      return [
        {
          ...base,
          hit: footHitOf({ cell, stage }),
          bar: footBarOf({ cell }),
          label: `Under ${nameOf({ id: zone.anchorId })}`,
          isGutter: false,
        },
      ];
    }
    const isStageLeft =
      zone.side === 'left' &&
      Math.abs(placed.x - stage.x) <= SAME_PX &&
      Math.abs(placed.height - stage.height) <= SAME_PX;
    if (!isStageLeft) {
      return [];
    }
    return [
      {
        ...base,
        hit: {
          x: stage.x,
          y: stage.y,
          width: LEFT_STRIP_PX,
          height: Math.max(END_PX, stage.height - END_PX),
        },
        bar: mark.bar,
        label: `Left of ${nameOf({ id: zone.anchorId })}`,
        isGutter: false,
      },
    ];
  });
};
