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
import { PANE_ROOT_ID } from '@goodboy/ui/pane-grid';
import type { StageFitHints } from '../../../../store/slices/shellStage/stageFitHintsOf';
import {
  stageToolTreeOf,
  type StageToolTree,
} from '../../../../store/slices/shellStage/stageToolTreeOf';
import type { StageRoom } from '../../../../store/slices/shellStage/types';
import { treesAreEqual } from '../../../../store/slices/shellStage/treesAreEqual';
import { stageTreeWithSolo } from '../../../../store/slices/shellStage/stageTreeWithSolo';
import { stageGuestRoomsOf } from './stageGuestRoomsOf';
import { stageRootSpotsOf } from './stageRootSpotsOf';
import { stageSideNameOf } from './stageSideNameOf';

type NameParams = {
  readonly id: string;
};

type WidthParams = {
  readonly tree: PaneNode;
};

type Params = {
  readonly tree: PaneNode | null;
  readonly soloId: string | null;
  readonly key: string;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly stage: PaneRect;
  readonly room: StageRoom;
  readonly hints: StageFitHints;
  readonly nameOf: (params: NameParams) => string;
  readonly widthOf?: (params: WidthParams) => number;
};

type RequestParams = PaneDropRequest;

type CellParams = {
  readonly cell: PaneCellBox;
};

type InsideParams = {
  readonly hit: PaneRect;
  readonly stage: PaneRect;
};

type FootParams = CellParams & {
  readonly stage: PaneRect;
};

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

const insideEdgesOf = ({ hit, stage }: InsideParams): PaneRect => {
  const x = Math.max(hit.x, stage.x + FOOT_STRIP_PX);
  const y = Math.max(hit.y, stage.y + FOOT_STRIP_PX);
  return {
    x,
    y,
    width: Math.max(0, Math.min(hit.x + hit.width, stage.x + stage.width) - x),
    height: Math.max(0, Math.min(hit.y + hit.height, stage.y + stage.height - FOOT_STRIP_PX) - y),
  };
};

const topHitOf = ({ cell }: CellParams): PaneRect => ({
  x: cell.rect.x,
  y: cell.rect.y,
  width: cell.rect.width,
  height: dropBandPxOf({ size: cell.rect.height }),
});

type SameParams = {
  readonly first: PaneRect;
  readonly second: PaneRect;
};

const isSameRect = ({ first, second }: SameParams): boolean =>
  Math.abs(first.x - second.x) <= SAME_PX &&
  Math.abs(first.y - second.y) <= SAME_PX &&
  Math.abs(first.width - second.width) <= SAME_PX &&
  Math.abs(first.height - second.height) <= SAME_PX;

const footBarOf = ({ cell }: CellParams): PaneRect => ({
  x: cell.rect.x + FOOT_INSET_PX,
  y: cell.rect.y + cell.rect.height - FOOT_INSET_PX - FOOT_BAR_PX,
  width: Math.max(0, cell.rect.width - FOOT_INSET_PX * 2),
  height: FOOT_BAR_PX,
});

type NextParams = Pick<PaneDropRequest, 'zone'>;

export const stageGuestSpotsOf = ({
  tree: saved,
  soloId,
  key,
  cells,
  stage,
  room,
  hints,
  nameOf,
  widthOf,
}: Params): ReadonlyArray<DockStageSpot> => {
  const alone: PaneNode | null = soloId === null ? null : { kind: 'leaf', id: soloId };
  const tree = stageTreeWithSolo({ tree: saved, soloId }) ?? alone;
  const [firstView, secondView] = paneLeavesOf({ tree });
  if (tree === null || firstView === undefined) {
    return [];
  }
  const treeAt = ({ anchorId, side }: Pick<DockStageSpot, 'anchorId' | 'side'>): StageToolTree =>
    stageToolTreeOf({ tree, key, anchorId, side, room, hints });
  const nextOf = ({ zone }: NextParams): StageToolTree | null =>
    zone.kind === 'edge' ? treeAt({ anchorId: zone.anchorId, side: zone.side }) : null;
  const landedOf = ({ tree: next }: WidthParams): ReadonlyArray<PaneLanding> =>
    paneRectsOf({
      tree: next,
      width: widthOf === undefined ? stage.width : widthOf({ tree: next }),
      height: room.height,
    }).map(({ id, x, y, width, height }) => ({
      id,
      rect: { x: x + stage.x, y: y + stage.y, width, height },
    }));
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
    const next = nextOf({ zone })?.tree ?? null;
    return next === null ? null : landedOf({ tree: next });
  };
  const others = cells.filter((cell) => cell.id !== key);
  const isAlone = secondView === undefined && others.length < 2;
  const roots = stageRootSpotsOf({
    toolKey: key,
    cells: others,
    stage,
    soloName: isAlone ? nameOf({ id: firstView.id }) : null,
    nextOf: ({ side }) => {
      const next = treeAt({ anchorId: PANE_ROOT_ID, side }).tree;
      return next === null || treesAreEqual({ first: tree, second: next }) ? null : next;
    },
    landedOf,
  });
  if (isAlone) {
    return roots;
  }
  const { marks, seams } = paneMarksOf({ cells: others, id: key, judge, landing });
  const inside = marks.flatMap((mark): ReadonlyArray<DockStageSpot> => {
    const { zone } = mark;
    if (zone.kind !== 'edge' || mark.bar === null) {
      return [];
    }
    const next = nextOf({ zone })?.tree ?? null;
    const landed = next === null ? [] : landedOf({ tree: next });
    const placed = landed.find((entry) => entry.id === key)?.rect;
    if (next === null || placed === undefined) {
      return [];
    }
    const base = {
      id: mark.id,
      anchorId: zone.anchorId,
      side: zone.side,
      landing: placed,
      bar: mark.bar,
      rooms: stageGuestRoomsOf({ cells: others, landed }),
      pageMinWidth: paneMinWidthOf({ tree: next }),
    };
    const seam = mark.isSeam ? seams.find((candidate) => candidate.zone === zone) : undefined;
    if (seam !== undefined) {
      const twin = nameOf({ id: seam.twin.anchorId });
      return [
        {
          ...base,
          hit: insideEdgesOf({ hit: seam.hit, stage }),
          label: `Between ${nameOf({ id: zone.anchorId })} and ${twin}`,
          isGutter: true,
        },
      ];
    }
    const cell = others.find((candidate) => candidate.id === zone.anchorId);
    if (cell === undefined || zone.side === 'left' || zone.side === 'right') {
      return [];
    }
    return zone.side === 'bottom'
      ? [
          {
            ...base,
            hit: footHitOf({ cell, stage }),
            bar: footBarOf({ cell }),
            label: stageSideNameOf({ side: 'bottom', title: nameOf({ id: zone.anchorId }) }),
            isGutter: false,
          },
        ]
      : [
          {
            ...base,
            hit: topHitOf({ cell }),
            label: stageSideNameOf({ side: 'top', title: nameOf({ id: zone.anchorId }) }),
            isGutter: false,
          },
        ];
  });
  return [
    ...roots,
    ...inside.filter(
      (spot) => !roots.some((root) => isSameRect({ first: root.landing, second: spot.landing })),
    ),
  ];
};
