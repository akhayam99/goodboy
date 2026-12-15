import {
  SPINE_FORK_BEND_PX,
  SPINE_LANE_X_PX,
  SPINE_MERGE_BEND_PX,
  SPINE_MERGE_REACH_PX,
} from './spineLayout';
import type { SpineNode } from './spineTypes';

export type SpineMeasuredNode = SpineNode & {
  readonly y: number;
};

export type SpinePath = {
  readonly key: string;
  readonly kind: 'trunk' | 'lane';
  readonly isDashed: boolean;
  readonly isMerged: boolean;
  readonly d: string;
};

type GeometryParams = {
  readonly nodes: ReadonlyArray<SpineMeasuredNode>;
};

type LaneParams = {
  readonly nodes: ReadonlyArray<SpineMeasuredNode>;
  readonly parent: SpineMeasuredNode;
  readonly parentIndex: number;
};

const X_TRUNK = SPINE_LANE_X_PX[0];
const X_LANE = SPINE_LANE_X_PX[1];

const trunkPathsOf = ({ nodes }: GeometryParams): ReadonlyArray<SpinePath> => {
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
        d: `M${X_TRUNK} ${upper.y} L${X_TRUNK} ${node.y}`,
      },
    ];
  });
};

const lanePathOf = ({ nodes, parent, parentIndex }: LaneParams): SpinePath | null => {
  const children = nodes
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => node.lane === 1 && node.parentId === parent.id);
  const head = children[0];
  const tail = children[children.length - 1];
  if (head === undefined || tail === undefined) {
    return null;
  }
  const direction = head.index > parentIndex ? 1 : -1;
  const nearest = direction === 1 ? head : tail;
  const farthest = direction === 1 ? tail : head;
  const first = nearest.node;
  const last = farthest.node;
  const lastIndex = farthest.index;
  const middle = (parent.y + first.y) / 2;
  const bend = middle - direction * SPINE_FORK_BEND_PX;
  let d = `M${X_TRUNK} ${parent.y} C${X_TRUNK} ${middle} ${X_LANE} ${bend} ${X_LANE} ${first.y}`;
  d += ` L${X_LANE} ${last.y}`;
  const beyond =
    direction === 1
      ? nodes.slice(lastIndex + 1).find((node) => node.lane === 0)
      : nodes
          .slice(0, lastIndex)
          .reverse()
          .find((node) => node.lane === 0);
  const isMerged = beyond !== undefined && children.every(({ node }) => node.isSettled);
  if (beyond !== undefined && isMerged) {
    const reach = Math.min(Math.abs(beyond.y - last.y), SPINE_MERGE_REACH_PX);
    const end = last.y + direction * reach;
    const pull = last.y + direction * SPINE_MERGE_BEND_PX;
    d += ` C${X_LANE} ${pull} ${X_TRUNK} ${pull} ${X_TRUNK} ${end}`;
  }
  return { key: `lane-${parent.id}`, kind: 'lane', isDashed: false, isMerged, d };
};

export const spineGeometryOf = ({ nodes }: GeometryParams): ReadonlyArray<SpinePath> => {
  const lanes = nodes.flatMap((node, index) => {
    if (node.lane !== 0) {
      return [];
    }
    const path = lanePathOf({ nodes, parent: node, parentIndex: index });
    return path === null ? [] : [path];
  });
  return [...trunkPathsOf({ nodes }), ...lanes];
};
