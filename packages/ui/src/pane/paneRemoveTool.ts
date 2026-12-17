import type { PaneNode } from './paneTree';
import { paneWithoutWhere } from './paneWithoutWhere';

type Params = {
  readonly tree: PaneNode;
  readonly key: string;
};

export const paneRemoveTool = ({ tree, key }: Params): PaneNode | null =>
  paneWithoutWhere({ tree, isTarget: ({ leaf }) => leaf.kind === 'tool' && leaf.key === key });
