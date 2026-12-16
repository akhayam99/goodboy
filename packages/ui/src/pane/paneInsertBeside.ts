import { paneInsertNode } from './paneInsertNode';
import type { PaneNode, PaneSide } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly anchorId: string;
  readonly id: string;
  readonly side: PaneSide;
};

export const paneInsertBeside = ({ tree, anchorId, id, side }: Params): PaneNode =>
  paneInsertNode({ tree, anchorId, incoming: { kind: 'leaf', id }, side });
