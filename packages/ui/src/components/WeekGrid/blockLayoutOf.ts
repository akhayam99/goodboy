import { CAL_LANE_MIN_PX, CAL_MORE_PX } from '../../calendarGeometry';
import type { WeekGridBlock } from './types';

export type PlacedBlock = Readonly<{
  key: string;
  left: number;
  width: number;
  level: number;
}>;

export type MoreChip = Readonly<{
  key: string;
  keys: ReadonlyArray<string>;
  startMinute: number;
  left: number;
  level: number;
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

type Group = {
  readonly startMinute: number;
  readonly level: number;
  readonly members: Array<WeekGridBlock>;
  endMinute: number;
};

const SIDE_BY_SIDE_MINUTES = 10;
const CASCADE_SHARE = 0.14;
const LEVEL_MAX = 3;
const PAD_PX = 2;
const GAP_PX = 2;

type SortParams = {
  readonly blocks: ReadonlyArray<WeekGridBlock>;
};

const sortedByStart = ({ blocks }: SortParams): ReadonlyArray<WeekGridBlock> =>
  [...blocks].sort(
    (first, second) => first.startMinute - second.startMinute || second.endMinute - first.endMinute,
  );

type LevelParams = {
  readonly groups: ReadonlyArray<Group>;
  readonly startMinute: number;
};

const cascadeLevelOf = ({ groups, startMinute }: LevelParams): number => {
  const overlapping = groups.filter((group) => group.endMinute > startMinute);
  if (overlapping.length === 0) {
    return 0;
  }
  return Math.min(LEVEL_MAX, 1 + Math.max(...overlapping.map((group) => group.level)));
};

const blockClustersOf = ({ blocks }: SortParams): ReadonlyArray<Group> => {
  const groups: Array<Group> = [];
  for (const block of sortedByStart({ blocks })) {
    const latest = groups[groups.length - 1];
    if (latest !== undefined && block.startMinute - latest.startMinute < SIDE_BY_SIDE_MINUTES) {
      latest.members.push(block);
      latest.endMinute = Math.max(latest.endMinute, block.endMinute);
      continue;
    }
    groups.push({
      startMinute: block.startMinute,
      level: cascadeLevelOf({ groups, startMinute: block.startMinute }),
      members: [block],
      endMinute: block.endMinute,
    });
  }
  return groups;
};

type LanesParams = {
  readonly available: number;
  readonly count: number;
  readonly lanesMax: number;
};

type Lanes = {
  readonly lanes: number;
  readonly hasMore: boolean;
};

const lanesOf = ({ available, count, lanesMax }: LanesParams): Lanes => {
  const fitting = Math.max(1, Math.min(lanesMax, Math.floor(available / CAL_LANE_MIN_PX)));
  if (count <= fitting) {
    return { lanes: count, hasMore: false };
  }
  const withChip = Math.floor((available - CAL_MORE_PX - GAP_PX) / CAL_LANE_MIN_PX);
  return { lanes: Math.max(1, Math.min(lanesMax, withChip)), hasMore: true };
};

export const blockLayoutOf = ({ blocks, columnWidth, lanesMax }: Params): BlockLayout => {
  const placed = new Map<string, PlacedBlock>();
  const more: Array<MoreChip> = [];
  for (const group of blockClustersOf({ blocks })) {
    const indent = Math.min(
      Math.round(group.level * CASCADE_SHARE * columnWidth),
      Math.max(0, columnWidth - 2 * PAD_PX - CAL_LANE_MIN_PX),
    );
    const available = columnWidth - indent - 2 * PAD_PX;
    const { lanes, hasMore } = lanesOf({ available, count: group.members.length, lanesMax });
    const room = hasMore ? available - CAL_MORE_PX - GAP_PX : available;
    const laneWidth = Math.max(
      (room - GAP_PX * (lanes - 1)) / lanes,
      Math.min(CAL_LANE_MIN_PX, available),
    );
    group.members.slice(0, lanes).forEach((block, lane) => {
      placed.set(block.key, {
        key: block.key,
        left: PAD_PX + indent + lane * (laneWidth + GAP_PX),
        width: laneWidth,
        level: group.level,
      });
    });
    if (hasMore) {
      const hidden = group.members.slice(lanes);
      more.push({
        key: `more-${group.members[0]?.key ?? ''}`,
        keys: hidden.map((block) => block.key),
        startMinute: group.startMinute,
        left: columnWidth - PAD_PX - CAL_MORE_PX,
        level: group.level,
      });
    }
  }
  return { placed, more };
};
