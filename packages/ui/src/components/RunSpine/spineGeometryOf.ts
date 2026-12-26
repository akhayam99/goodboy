import {
  SPINE_FORK_BEND_PX,
  SPINE_FORK_REACH_PX,
  SPINE_LANE_X_PX,
  SPINE_MERGE_BEND_PX,
  SPINE_MERGE_REACH_PX,
} from './spineLayout';
import type { SpineLaneTone, SpineNode } from './spineTypes';

export type SpineMeasuredNode = SpineNode & {
  readonly y: number;
};

export type SpinePath = {
  readonly key: string;
  readonly kind: 'trunk' | 'lane';
  readonly isDashed: boolean;
  readonly isMerged: boolean;
  readonly isLive: boolean;
  readonly tone: SpineLaneTone | null;
  readonly d: string;
};

type LaneXs = readonly [number, number];

type GeometryParams = {
  readonly nodes: ReadonlyArray<SpineMeasuredNode>;
  readonly laneXs?: LaneXs;
};

type TrunkParams = {
  readonly nodes: ReadonlyArray<SpineMeasuredNode>;
  readonly laneXs: LaneXs;
};

type LaneParams = {
  readonly nodes: ReadonlyArray<SpineMeasuredNode>;
  readonly parent: SpineMeasuredNode;
  readonly parentIndex: number;
  readonly laneXs: LaneXs;
};

const trunkPathsOf = ({ nodes, laneXs }: TrunkParams): ReadonlyArray<SpinePath> => {
  const [trunkX] = laneXs;
  const tops = nodes.filter((node) => node.lane === 0);
  return tops.flatMap((upper, index) => {
    const node = tops[index + 1];
    if (node === undefined) {
      return [];
    }
    return [
      {
        key: `trunk-${upper.id}-${node.id}`,
        kind: 'trunk' as const,
        isDashed: upper.state === 'queued' || node.state === 'queued',
        isMerged: false,
        isLive: false,
        tone: null,
        d: `M${trunkX} ${upper.y} L${trunkX} ${node.y}`,
      },
    ];
  });
};

const lanePathsOf = ({
  nodes,
  parent,
  parentIndex,
  laneXs,
}: LaneParams): ReadonlyArray<SpinePath> => {
  const [trunkX, laneX] = laneXs;
  const children = nodes
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => node.lane === 1 && node.parentId === parent.id);
  const head = children[0];
  const tail = children[children.length - 1];
  if (head === undefined || tail === undefined) {
    return [];
  }
  const direction = head.index > parentIndex ? 1 : -1;
  const nearest = direction === 1 ? head : tail;
  const farthest = direction === 1 ? tail : head;
  const first = nearest.node;
  const last = farthest.node;
  const lastIndex = farthest.index;
  const reach = Math.min(Math.abs(first.y - parent.y), SPINE_FORK_REACH_PX);
  const forkEnd = parent.y + direction * reach;
  const middle = (parent.y + forkEnd) / 2;
  const bend = middle - direction * SPINE_FORK_BEND_PX;
  let d = `M${trunkX} ${parent.y} C${trunkX} ${middle} ${laneX} ${bend} ${laneX} ${forkEnd}`;
  if (forkEnd !== first.y) {
    d += ` L${laneX} ${first.y}`;
  }
  d += ` L${laneX} ${last.y}`;
  const beyond =
    direction === 1
      ? nodes.slice(lastIndex + 1).find((node) => node.lane === 0)
      : nodes
          .slice(0, lastIndex)
          .reverse()
          .find((node) => node.lane === 0);
  const isRunLane = head.node.isRunLane === true;
  const isMerged =
    isRunLane || (beyond !== undefined && children.every(({ node }) => node.isSettled));
  const tails: SpinePath[] = [];
  if (isMerged) {
    const room = beyond === undefined ? SPINE_MERGE_REACH_PX : Math.abs(beyond.y - last.y);
    const reach = Math.min(room, SPINE_MERGE_REACH_PX);
    const end = last.y + direction * reach;
    const pull = last.y + direction * SPINE_MERGE_BEND_PX;
    d += ` C${laneX} ${pull} ${trunkX} ${pull} ${trunkX} ${end}`;
    const lastTop = nodes.filter((node) => node.lane === 0).pop();
    if (beyond === undefined && direction === 1 && lastTop !== undefined && lastTop.y < end) {
      tails.push({
        key: `tail-${parent.id}`,
        kind: 'trunk',
        isDashed: false,
        isMerged: false,
        isLive: false,
        tone: null,
        d: `M${trunkX} ${lastTop.y} L${trunkX} ${end}`,
      });
    }
  }
  const isLive = isRunLane && parent.state === 'running';
  return [
    {
      key: `lane-${parent.id}`,
      kind: 'lane',
      isDashed: false,
      isMerged,
      isLive,
      tone: head.node.laneTone ?? null,
      d,
    },
    ...tails,
  ];
};

export const spineGeometryOf = ({
  nodes,
  laneXs = SPINE_LANE_X_PX,
}: GeometryParams): ReadonlyArray<SpinePath> => {
  const lanes = nodes.flatMap((node, index) => {
    if (node.lane !== 0) {
      return [];
    }
    return lanePathsOf({ nodes, parent: node, parentIndex: index, laneXs });
  });
  return [...trunkPathsOf({ nodes, laneXs }), ...lanes];
};
