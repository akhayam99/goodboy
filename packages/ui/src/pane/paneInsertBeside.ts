import { paneNormalized } from './paneNormalized';
import type { PaneAxis, PaneNode, PaneSide } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly anchorId: string;
  readonly id: string;
  readonly side: PaneSide;
};

type NodeParams = {
  readonly node: PaneNode;
  readonly anchorId: string;
  readonly id: string;
  readonly axis: PaneAxis;
  readonly isBefore: boolean;
};

const insertIn = ({ node, anchorId, id, axis, isBefore }: NodeParams): PaneNode => {
  const incoming: PaneNode = { kind: 'leaf', id };
  if (node.kind === 'leaf') {
    if (node.id !== anchorId) {
      return node;
    }
    return {
      kind: 'split',
      axis,
      weights: [0.5, 0.5],
      children: isBefore ? [incoming, node] : [node, incoming],
    };
  }
  const index = node.children.findIndex((child) => child.kind === 'leaf' && child.id === anchorId);
  if (index !== -1 && node.axis === axis) {
    const anchor = node.children[index];
    if (anchor === undefined) {
      return node;
    }
    const pair = isBefore ? [incoming, anchor] : [anchor, incoming];
    return {
      ...node,
      weights: Array.from(
        { length: node.children.length + 1 },
        () => 1 / (node.children.length + 1),
      ),
      children: node.children.flatMap((child, at) => (at === index ? pair : [child])),
    };
  }
  return {
    ...node,
    children: node.children.map((child) => insertIn({ node: child, anchorId, id, axis, isBefore })),
  };
};

export const paneInsertBeside = ({ tree, anchorId, id, side }: Params): PaneNode =>
  paneNormalized({
    node: insertIn({
      node: tree,
      anchorId,
      id,
      axis: side === 'left' || side === 'right' ? 'row' : 'column',
      isBefore: side === 'left' || side === 'top',
    }),
  });
