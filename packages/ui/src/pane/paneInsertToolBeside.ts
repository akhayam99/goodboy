import { paneInsertNode } from './paneInsertNode';
import type { PaneNode, PaneSide } from './paneTree';

type Params = {
  readonly tree: PaneNode;
  readonly anchorId: string;
  readonly key: string;
  readonly side: PaneSide;
};

export const paneInsertToolBeside = ({ tree, anchorId, key, side }: Params): PaneNode =>
  paneInsertNode({ tree, anchorId, incoming: { kind: 'tool', key }, side });
