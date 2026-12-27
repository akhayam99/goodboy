import {
  CAL_HOUR_PX,
  CAL_LANE_MIN_PX,
  CAL_LINE_BESIDE_PX,
  CAL_LINE_BESIDE_WIDE_PX,
  CAL_LINE_HEIGHT_PX,
  CAL_LINE_MINUTES,
  CAL_LINE_WIDE_COLUMN_PX,
  CAL_MORE_GAP_PX,
  CAL_MORE_HEIGHT_PX,
  CAL_MORE_NARROW_PX,
  CAL_MORE_WIDE_PX,
  CAL_NARROW_COLUMN_PX,
  CAL_STACK_DROP_PX,
  CAL_STACK_MAX,
  CAL_STACK_OFFSET_NARROW_PX,
  CAL_STACK_OFFSET_PX,
  type CalendarOverlap,
} from '../../calendarGeometry';
import { laneAssignmentOf, type LaneCluster } from './laneAssignmentOf';
import { listOf } from './listOf';
import type { WeekGridBlock, WeekGridLine } from './types';

export type PlacedBlock = Readonly<{
  key: string;
  overlap: CalendarOverlap;
  left: number;
  width: number;
  lane: number;
  lanes: number;
  hasMore: boolean;
  reservePx: number;
  isNarrow: boolean;
  dropPx: number;
  hasLabel: boolean;
  clearPx: number | null;
}>;

export type MoreChip = Readonly<{
  key: string;
  keys: ReadonlyArray<string>;
  hiddenCount: number;
  isNarrow: boolean;
  label: string;
  startMinute: number;
}>;

export type PlacedLine = Readonly<{
  line: WeekGridLine;
  widthPx: number | null;
  dropPx: number;
}>;

export type BlockLayout = Readonly<{
  lines: ReadonlyArray<PlacedLine>;
  placed: ReadonlyMap<string, PlacedBlock>;
  more: ReadonlyArray<MoreChip>;
}>;

type Params = {
  readonly blocks: ReadonlyArray<WeekGridBlock>;
  readonly lines?: ReadonlyArray<WeekGridLine>;
  readonly columnWidth: number;
  readonly lanesMax: number;
  readonly overlap: CalendarOverlap;
};

const PAD_PX = 2;
const GAP_PX = 2;
const HOUR_MINUTES = 60;

type ChipParams = {
  readonly isNarrow: boolean;
};

export const moreWidthOf = ({ isNarrow }: ChipParams): number =>
  isNarrow ? CAL_MORE_NARROW_PX : CAL_MORE_WIDE_PX;

export const moreChipLeftOf = ({ isNarrow }: ChipParams): string =>
  `calc(100% - ${PAD_PX + moreWidthOf({ isNarrow })}px)`;

type BoxParams = {
  readonly overlap: CalendarOverlap;
  readonly lane: number;
  readonly lanes: number;
  readonly reservePx: number;
  readonly isNarrow: boolean;
};

export type LaneBox = Readonly<{
  left: string;
  width: string;
}>;

const stackOffsetOf = ({ isNarrow }: ChipParams): number =>
  isNarrow ? CAL_STACK_OFFSET_NARROW_PX : CAL_STACK_OFFSET_PX;

type ReserveParams = ChipParams & {
  readonly hasMore: boolean;
  readonly linePx: number;
};

const reserveOf = ({ hasMore, isNarrow, linePx }: ReserveParams): number =>
  Math.max(hasMore ? moreWidthOf({ isNarrow }) + CAL_MORE_GAP_PX : 0, linePx);

type SpanParams = {
  readonly startMinute: number;
  readonly endMinute: number;
};

type MeetParams = SpanParams & {
  readonly line: WeekGridLine;
};

const isMetBy = ({ line, startMinute, endMinute }: MeetParams): boolean =>
  line.minute < endMinute && line.minute + CAL_LINE_MINUTES > startMinute;

type WidthParams = {
  readonly columnWidth: number;
};

const besideWidthOf = ({ columnWidth }: WidthParams): number =>
  columnWidth >= CAL_LINE_WIDE_COLUMN_PX ? CAL_LINE_BESIDE_WIDE_PX : CAL_LINE_BESIDE_PX;

export const laneBoxOf = ({ overlap, lane, lanes, reservePx, isNarrow }: BoxParams): LaneBox => {
  if (overlap === 'stack') {
    const shift = lane * stackOffsetOf({ isNarrow });
    return {
      left: `calc(${PAD_PX}px + ${shift}px)`,
      width: `calc(100% - ${2 * PAD_PX + shift + reservePx}px)`,
    };
  }
  const reserved = 2 * PAD_PX + reservePx + GAP_PX * (lanes - 1);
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
  readonly isNarrow: boolean;
};

type Fit = {
  readonly lanes: number;
  readonly hasMore: boolean;
};

const fitOf = ({ available, cluster, lanesMax, isNarrow }: FitParams): Fit => {
  const wanted = Math.min(cluster.laneCount, Math.max(1, lanesMax));
  const widthFits = Math.max(1, Math.floor((available + GAP_PX) / (CAL_LANE_MIN_PX + GAP_PX)));
  if (cluster.laneCount <= wanted && cluster.laneCount <= widthFits) {
    return { lanes: cluster.laneCount, hasMore: false };
  }
  const withChip = Math.floor(
    (available - moreWidthOf({ isNarrow }) - CAL_MORE_GAP_PX + GAP_PX) / (CAL_LANE_MIN_PX + GAP_PX),
  );
  return { lanes: Math.max(1, Math.min(wanted, withChip)), hasMore: true };
};

type StackFitParams = {
  readonly cluster: LaneCluster;
};

const stackFitOf = ({ cluster }: StackFitParams): Fit => ({
  lanes: Math.min(cluster.laneCount, CAL_STACK_MAX),
  hasMore: cluster.laneCount > CAL_STACK_MAX,
});

type OverlapParams = {
  readonly band: WeekGridBlock;
  readonly meetings: ReadonlyArray<WeekGridBlock>;
};

const isOverlappedOf = ({ band, meetings }: OverlapParams): boolean =>
  meetings.some(
    (meeting) => meeting.startMinute < band.endMinute && band.startMinute < meeting.endMinute,
  );

type LaneOfParams = {
  readonly cluster: LaneCluster;
  readonly other: WeekGridBlock;
};

const laneOf = ({ cluster, other }: LaneOfParams): number =>
  cluster.members.find((member) => member.key === other.key)?.lane ?? 0;

type DropParams = {
  readonly block: WeekGridBlock;
  readonly under: ReadonlyArray<WeekGridBlock>;
};

type PxParams = {
  readonly minutes: number;
};

const pxOf = ({ minutes }: PxParams): number => (minutes / HOUR_MINUTES) * CAL_HOUR_PX;

const dropOf = ({ block, under }: DropParams): number => {
  const cover = under
    .filter(
      (other) => other.startMinute <= block.startMinute && other.endMinute > block.startMinute,
    )
    .sort((first, second) => second.startMinute - first.startMinute)[0];
  if (cover === undefined) {
    return 0;
  }
  const gap = pxOf({ minutes: block.startMinute - cover.startMinute });
  return Math.max(0, CAL_STACK_DROP_PX - gap);
};

type ClearParams = {
  readonly block: WeekGridBlock;
  readonly dropPx: number;
  readonly over: ReadonlyArray<WeekGridBlock>;
};

const clearOf = ({ block, dropPx, over }: ClearParams): number | null => {
  const starts = over
    .filter((other) => other.startMinute < block.endMinute && other.endMinute > block.startMinute)
    .map((other) => {
      const gap = pxOf({ minutes: other.startMinute - block.startMinute });
      return Math.max(gap, CAL_STACK_DROP_PX) - dropPx;
    });
  return starts.length === 0 ? null : Math.min(...starts);
};

export const blockLayoutOf = ({
  blocks,
  lines = [],
  columnWidth,
  lanesMax,
  overlap,
}: Params): BlockLayout => {
  const placed = new Map<string, PlacedBlock>();
  const more: Array<MoreChip> = [];
  const isNarrow = columnWidth < CAL_NARROW_COLUMN_PX;
  const available = Math.max(columnWidth - 2 * PAD_PX, 0);
  const besidePx = besideWidthOf({ columnWidth });
  const beside = new Map<string, number>();
  const linePxOf = ({ startMinute, endMinute }: SpanParams): number => {
    const met = lines.filter((line) => isMetBy({ line, startMinute, endMinute }));
    for (const line of met) {
      beside.set(line.key, beside.get(line.key) ?? 0);
    }
    return met.length === 0 ? 0 : besidePx + CAL_MORE_GAP_PX;
  };
  const meetings = blocks.filter((block) => block.isBand !== true);
  const blockOf = new Map(blocks.map((block) => [block.key, block]));
  for (const band of blocks.filter((block) => block.isBand === true)) {
    const reservePx = linePxOf(band);
    placed.set(band.key, {
      key: band.key,
      overlap,
      left: PAD_PX,
      width: Math.max(available - reservePx, 0),
      lane: 0,
      lanes: 1,
      hasMore: false,
      reservePx,
      isNarrow,
      dropPx: 0,
      hasLabel: !isOverlappedOf({ band, meetings }),
      clearPx: null,
    });
  }
  for (const cluster of laneAssignmentOf({ blocks: meetings })) {
    const linePx = linePxOf(cluster);
    const { lanes, hasMore } =
      overlap === 'stack'
        ? stackFitOf({ cluster })
        : fitOf({ available: available - linePx, cluster, lanesMax, isNarrow });
    const reserve = reserveOf({ hasMore, isNarrow, linePx });
    const room = available - reserve;
    const offset = stackOffsetOf({ isNarrow });
    const laneWidth = Math.max((room - GAP_PX * (lanes - 1)) / lanes, 0);
    const shown = cluster.members
      .filter((member) => member.lane < lanes)
      .map((member) => blockOf.get(member.key))
      .filter((block): block is WeekGridBlock => block !== undefined);
    for (const member of cluster.members) {
      const block = blockOf.get(member.key);
      if (member.lane >= lanes || block === undefined) {
        continue;
      }
      const isStack = overlap === 'stack';
      const dropPx =
        isStack && member.lane > 0
          ? dropOf({
              block,
              under: shown.filter((other) => laneOf({ cluster, other }) < member.lane),
            })
          : 0;
      placed.set(member.key, {
        key: member.key,
        overlap,
        left: isStack ? PAD_PX + member.lane * offset : PAD_PX + member.lane * (laneWidth + GAP_PX),
        width: isStack ? Math.max(room - member.lane * offset, 0) : laneWidth,
        lane: member.lane,
        lanes,
        hasMore,
        reservePx: reserve,
        isNarrow,
        dropPx,
        hasLabel: true,
        clearPx: isStack
          ? clearOf({
              block,
              dropPx,
              over: shown.filter((other) => laneOf({ cluster, other }) > member.lane),
            })
          : null,
      });
    }
    if (hasMore) {
      let freePx = CAL_MORE_HEIGHT_PX + PAD_PX;
      for (const line of lines) {
        const gap = pxOf({ minutes: line.minute - cluster.startMinute });
        if (beside.has(line.key) && gap > -CAL_LINE_HEIGHT_PX && gap < freePx) {
          beside.set(line.key, freePx - gap);
          freePx += CAL_LINE_HEIGHT_PX + PAD_PX;
        }
      }
      const hidden = cluster.members.filter((member) => member.lane >= lanes);
      more.push({
        key: `more-${cluster.members[0]?.key ?? ''}`,
        keys: cluster.members.map((member) => member.key),
        hiddenCount: hidden.length,
        isNarrow,
        label: listOf({
          items: hidden.map((member) => {
            const block = blockOf.get(member.key);
            return block === undefined ? '' : `${block.title} ${block.timeLabel}`;
          }),
        }),
        startMinute: cluster.startMinute,
      });
    }
  }
  return {
    placed,
    more,
    lines: lines.map((line) => ({
      line,
      widthPx: beside.has(line.key) ? besidePx : null,
      dropPx: beside.get(line.key) ?? 0,
    })),
  };
};
