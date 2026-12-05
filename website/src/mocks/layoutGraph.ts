import { convexHull } from './convexHull';
import type { GraphMode } from './GraphMode';
import { GRAPH_WIDTH } from './GRAPH_WIDTH';
import { NODE_WIDTH } from './NODE_WIDTH';

const PAD = 80;
const HULL_PAD = 10;
const NODE_HALF = 15;
const MODEL_DROP = 22;
const LABEL_GAP = 40;
const EDGE = 24;
const LABEL_HEIGHT = 20;

type GraphNode = GraphMode['nodes'][number];

type DepthParams = {
  readonly node: GraphNode;
};

type Params = {
  readonly mode: GraphMode;
};

export const layoutGraph = ({ mode }: Params) => {
  const step = (GRAPH_WIDTH - PAD * 2) / mode.lastCol;
  const byId = new Map(mode.nodes.map((node) => [node.id, node]));
  const depthOf = new Map<string, number>();
  const readDepth = ({ node }: DepthParams): number => {
    const known = depthOf.get(node.id);
    if (known !== undefined) {
      return known;
    }
    const parents = node.parents.flatMap((id) => {
      const parent = byId.get(id);
      return parent === undefined ? [] : [readDepth({ node: parent }) + 1];
    });
    const depth = parents.length > 0 ? Math.max(...parents) : 0;
    depthOf.set(node.id, depth);
    return depth;
  };
  const nodes = mode.nodes.map((node) => ({
    ...node,
    x: PAD + node.col * step,
    w: NODE_WIDTH[node.kind] ?? 100,
    depth: readDepth({ node }),
  }));
  const placed = new Map(nodes.map((node) => [node.id, node]));
  const edges = nodes.flatMap((child) =>
    child.parents.flatMap((parentId) => {
      const parent = placed.get(parentId);
      if (parent === undefined) {
        return [];
      }
      const a: readonly [number, number] = [parent.x + parent.w / 2, parent.y];
      const b: readonly [number, number] = [child.x - child.w / 2, child.y];
      const dx = (b[0] - a[0]) / 2;
      return [
        {
          id: `${parent.id}-${child.id}`,
          d: `M${a[0]} ${a[1]}C${a[0] + dx} ${a[1]} ${b[0] - dx} ${b[1]} ${b[0]} ${b[1]}`,
          a,
          b,
          lane: child.lane ?? parent.lane ?? null,
          depth: parent.depth,
        },
      ];
    }),
  );
  const hulls = mode.lanes.map((lane, index) => {
    const members = nodes.filter((node) => node.lane === lane.id);
    const corners = members.flatMap((node) => {
      const left = node.x - node.w / 2 - HULL_PAD;
      const right = node.x + node.w / 2 + HULL_PAD;
      const top = node.y - NODE_HALF - HULL_PAD;
      const bottom = node.y + NODE_HALF + HULL_PAD + (node.model === undefined ? 0 : MODEL_DROP);
      return [
        [left, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ] as const;
    });
    const ys = members.map((node) => node.y);
    const xs = members.map((node) => node.x - node.w / 2);
    const isBelow = mode.key === 'two' && index > 0;
    return {
      ...lane,
      points: convexHull({ points: corners })
        .map((point) => point.join(','))
        .join(' '),
      labelX: Math.min(...xs),
      labelY: isBelow ? Math.max(...ys) + LABEL_GAP + MODEL_DROP : Math.min(...ys) - LABEL_GAP,
    };
  });
  const isHulled = mode.key !== 'many';
  const reach = isHulled ? HULL_PAD + 10 : 0;
  const tops = [
    ...nodes.map((node) => node.y - (node.kind === 'lead' ? 20 : NODE_HALF) - reach),
    ...(isHulled ? hulls.map((hull) => hull.labelY) : []),
  ];
  const bottoms = [
    ...nodes.map(
      (node) => node.y + NODE_HALF + (node.model === undefined ? 0 : MODEL_DROP) + reach,
    ),
    ...(isHulled ? hulls.map((hull) => hull.labelY + LABEL_HEIGHT) : []),
  ];
  const top = Math.min(...tops) - EDGE;
  return { nodes, edges, hulls, top, height: Math.max(...bottoms) + EDGE - top };
};
