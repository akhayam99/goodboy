import { CAL_BLOCK_MIN_PX, CAL_HOUR_PX } from '../../calendarGeometry';
import type { WeekGridBlock } from './types';

export type LaneMember = Readonly<{
  key: string;
  lane: number;
  startMinute: number;
}>;

export type LaneCluster = Readonly<{
  startMinute: number;
  endMinute: number;
  laneCount: number;
  members: ReadonlyArray<LaneMember>;
}>;

type Params = {
  readonly blocks: ReadonlyArray<WeekGridBlock>;
};

const HOUR_MINUTES = 60;

const MIN_BLOCK_MINUTES = Math.ceil((CAL_BLOCK_MIN_PX / CAL_HOUR_PX) * HOUR_MINUTES);

type EndParams = {
  readonly block: WeekGridBlock;
};

const shownEndOf = ({ block }: EndParams): number =>
  Math.max(block.endMinute, block.startMinute + MIN_BLOCK_MINUTES);

const sortedOf = ({ blocks }: Params): ReadonlyArray<WeekGridBlock> =>
  [...blocks].sort((first, second) => {
    const startDelta = first.startMinute - second.startMinute;
    if (startDelta !== 0) {
      return startDelta;
    }
    const endDelta = shownEndOf({ block: second }) - shownEndOf({ block: first });
    if (endDelta !== 0) {
      return endDelta;
    }
    return first.key.localeCompare(second.key);
  });

type OpenCluster = {
  readonly startMinute: number;
  readonly members: Array<LaneMember>;
  readonly laneEnds: Array<number>;
  endMinute: number;
};

type ClosedParams = {
  readonly cluster: OpenCluster;
};

const closedOf = ({ cluster }: ClosedParams): LaneCluster => ({
  startMinute: cluster.startMinute,
  endMinute: cluster.endMinute,
  laneCount: cluster.laneEnds.length,
  members: cluster.members,
});

export const laneAssignmentOf = ({ blocks }: Params): ReadonlyArray<LaneCluster> => {
  const clusters: Array<LaneCluster> = [];
  let open: OpenCluster | null = null;
  for (const block of sortedOf({ blocks })) {
    const end = shownEndOf({ block });
    if (open !== null && block.startMinute >= open.endMinute) {
      clusters.push(closedOf({ cluster: open }));
      open = null;
    }
    const cluster: OpenCluster = open ?? {
      startMinute: block.startMinute,
      members: [],
      laneEnds: [],
      endMinute: end,
    };
    open = cluster;
    const free = cluster.laneEnds.findIndex((laneEnd) => laneEnd <= block.startMinute);
    const lane = free === -1 ? cluster.laneEnds.length : free;
    cluster.laneEnds[lane] = end;
    cluster.endMinute = Math.max(cluster.endMinute, end);
    cluster.members.push({ key: block.key, lane, startMinute: block.startMinute });
  }
  if (open !== null) {
    clusters.push(closedOf({ cluster: open }));
  }
  return clusters;
};
