import { paneMinSizeOf } from './paneMinSizeOf';
import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
};

export const paneMinWidthOf = ({ tree }: Params): number =>
  tree === null ? 0 : paneMinSizeOf({ tree, axis: 'row' });
