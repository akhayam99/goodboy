import { paneInsertAtRoot } from './paneInsertAtRoot';
import { paneLeafIdOf } from './paneLeafIdOf';
import { paneNormalized } from './paneNormalized';
import { PANE_ROOT_ID } from './paneRootId';
import type { PaneAnyLeaf, PaneAxis, PaneNode, PaneSide } from './paneTree';
import { paneWeightsWithShare } from './paneWeightsWithShare';

type Params = {
  readonly tree: PaneNode;
  readonly anchorId: string;
  readonly incoming: PaneAnyLeaf;
  readonly side: PaneSide;
};

type NodeParams = {
  readonly node: PaneNode;
  readonly anchorId: string;
  readonly incoming: PaneAnyLeaf;
  readonly axis: PaneAxis;
  readonly isBefore: boolean;
};

const insertIn = ({ node, anchorId, incoming, axis, isBefore }: NodeParams): PaneNode => {
  if (node.kind !== 'split') {
    if (paneLeafIdOf({ node }) !== anchorId) {
      return node;
    }
    return {
      kind: 'split',
      axis,
      weights: [0.5, 0.5],
      children: isBefore ? [incoming, node] : [node, incoming],
    };
  }
  const index = node.children.findIndex(
    (child) => child.kind !== 'split' && paneLeafIdOf({ node: child }) === anchorId,
  );
  if (index !== -1 && node.axis === axis) {
    const anchor = node.children[index];
    if (anchor === undefined) {
      return node;
    }
    const pair = isBefore ? [incoming, anchor] : [anchor, incoming];
    return {
      ...node,
      weights: paneWeightsWithShare({ weights: node.weights, index }),
      children: node.children.flatMap((child, at) => (at === index ? pair : [child])),
    };
  }
  return {
    ...node,
    children: node.children.map((child) =>
      insertIn({ node: child, anchorId, incoming, axis, isBefore }),
    ),
  };
};

export const paneInsertNode = ({ tree, anchorId, incoming, side }: Params): PaneNode =>
  anchorId === PANE_ROOT_ID
    ? paneInsertAtRoot({ tree, incoming, side })
    : paneNormalized({
        node: insertIn({
          node: tree,
          anchorId,
          incoming,
          axis: side === 'left' || side === 'right' ? 'row' : 'column',
          isBefore: side === 'left' || side === 'top',
        }),
      });
