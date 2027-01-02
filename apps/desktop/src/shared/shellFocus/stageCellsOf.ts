import { paneRectsOf, type PaneLeafRect, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
};

const REFERENCE_PX = 4000;

export const stageCellsOf = ({ tree }: Params): ReadonlyArray<PaneLeafRect> =>
  paneRectsOf({ tree, width: REFERENCE_PX, height: REFERENCE_PX });
