import { CAL_LANE_MIN_PX, CAL_MORE_PX } from '../../calendarGeometry';
import { laneAssignmentOf, type LaneCluster } from './laneAssignmentOf';
import { listOf } from './listOf';
import type { WeekGridBlock } from './types';

export type PlacedBlock = Readonly<{
  key: string;
  left: number;
  width: number;
  lane: number;
  lanes: number;
  hasMore: boolean;
  hasLabel: boolean;
}>;

export type MoreChip = Readonly<{
  key: string;
  keys: ReadonlyArray<string>;
  label: string;
  startMinute: number;
}>;

export type BlockLayout = Readonly<{
  placed: ReadonlyMap<string, PlacedBlock>;
  more: ReadonlyArray<MoreChip>;
}>;

type Params = {
  readonly blocks: ReadonlyArray<WeekGridBlock>;
  readonly columnWidth: number;
  readonly lanesMax: number;
};

const PAD_PX = 2;
const GAP_PX = 2;

export const MORE_CHIP_LEFT = `calc(100% - ${PAD_PX + CAL_MORE_PX}px)`;

type BoxParams = {
  readonly lane: number;
  readonly lanes: number;
  readonly hasMore: boolean;
};

export type LaneBox = Readonly<{
  left: string;
  width: string;
}>;

export const laneBoxOf = ({ lane, lanes, hasMore }: BoxParams): LaneBox => {
  const reserved = 2 * PAD_PX + (hasMore ? CAL_MORE_PX + GAP_PX : 0) + GAP_PX * (lanes - 1);
  const laneWidth = `(100% - ${reserved}px) / ${lanes}`;
  return {
    left: `calc(${PAD_PX}px + ${lane} * (${laneWidth} + ${GAP_PX}px))`,
    width: `calc(${laneWidth})`,
  };
};

type FitParams = {
  readonly available: number;
  readonly cluster: LaneCluster;
  readonly lanesMax: number;
};

type Fit = {
  readonly lanes: number;
  readonly hasMore: boolean;
};

const fitOf = ({ available, cluster, lanesMax }: FitParams): Fit => {
  const wanted = Math.min(cluster.laneCount, Math.max(1, lanesMax));
  const widthFits = Math.max(1, Math.floor((available + GAP_PX) / (CAL_LANE_MIN_PX + GAP_PX)));
  if (cluster.laneCount <= wanted && cluster.laneCount <= widthFits) {
    return { lanes: cluster.laneCount, hasMore: false };
  }
  const withChip = Math.floor((available - CAL_MORE_PX) / (CAL_LANE_MIN_PX + GAP_PX));
  return { lanes: Math.max(1, Math.min(wanted, withChip)), hasMore: true };
};

type OverlapParams = {
  readonly band: WeekGridBlock;
  readonly meetings: ReadonlyArray<WeekGridBlock>;
};

const isOverlappedOf = ({ band, meetings }: OverlapParams): boolean =>
  meetings.some(
    (meeting) => meeting.startMinute < band.endMinute && band.startMinute < meeting.endMinute,
  );

export const blockLayoutOf = ({ blocks, columnWidth, lanesMax }: Params): BlockLayout => {
  const placed = new Map<string, PlacedBlock>();
  const more: Array<MoreChip> = [];
  const available = Math.max(columnWidth - 2 * PAD_PX, 0);
  const meetings = blocks.filter((block) => block.isBand !== true);
  const labelOf = new Map(blocks.map((block) => [block.key, `${block.title} ${block.timeLabel}`]));
  for (const band of blocks.filter((block) => block.isBand === true)) {
    placed.set(band.key, {
      key: band.key,
      left: PAD_PX,
      width: available,
      lane: 0,
      lanes: 1,
      hasMore: false,
      hasLabel: !isOverlappedOf({ band, meetings }),
    });
  }
  for (const cluster of laneAssignmentOf({ blocks: meetings })) {
    const { lanes, hasMore } = fitOf({ available, cluster, lanesMax });
    const room = hasMore ? available - CAL_MORE_PX - GAP_PX : available;
    const laneWidth = Math.max((room - GAP_PX * (lanes - 1)) / lanes, 0);
    for (const member of cluster.members) {
      if (member.lane < lanes) {
        placed.set(member.key, {
          key: member.key,
          left: PAD_PX + member.lane * (laneWidth + GAP_PX),
          width: laneWidth,
          lane: member.lane,
          lanes,
          hasMore,
          hasLabel: true,
        });
      }
    }
    const hidden = cluster.members.filter((member) => member.lane >= lanes);
    const first = hidden[0];
    if (first !== undefined) {
      more.push({
        key: `more-${first.key}`,
        keys: hidden.map((member) => member.key),
        label: listOf({ items: hidden.map((member) => labelOf.get(member.key) ?? '') }),
        startMinute: cluster.startMinute,
      });
    }
  }
  return { placed, more };
};
