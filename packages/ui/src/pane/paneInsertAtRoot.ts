import { paneNormalized } from './paneNormalized';
import type { PaneAnyLeaf, PaneNode, PaneSide } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly incoming: PaneAnyLeaf;
  readonly side: PaneSide;
};

export const paneInsertAtRoot = ({ tree, incoming, side }: Params): PaneNode => {
  const axis = side === 'left' || side === 'right' ? 'row' : 'column';
  const isBefore = side === 'left' || side === 'top';
  const along = tree.kind === 'split' && tree.axis === axis ? tree.children.length : 1;
  const own = 1 / (along + 1);
  return paneNormalized({
    node: {
      kind: 'split',
      axis,
      weights: isBefore ? [own, 1 - own] : [1 - own, own],
      children: isBefore ? [incoming, tree] : [tree, incoming],
    },
  });
};
