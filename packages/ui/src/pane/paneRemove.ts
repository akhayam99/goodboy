import type { PaneNode } from './paneTree';
import { paneWithoutWhere } from './paneWithoutWhere';

type Params = {
  readonly tree: PaneNode;
  readonly id: string;
};

export const paneRemove = ({ tree, id }: Params): PaneNode | null =>
  paneWithoutWhere({ tree, isTarget: ({ leaf }) => leaf.kind === 'leaf' && leaf.id === id });
