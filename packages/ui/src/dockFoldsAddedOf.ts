import { dockFoldedOf, type DockGhostFold } from './dockGhostOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import type { DockGroups } from './dockLayoutAfterMove';

type Params = {
  readonly was: ReadonlyArray<DockGhostFold>;
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly groups: DockGroups;
};

export const dockFoldsAddedOf = ({ was, boxes, groups }: Params): ReadonlyArray<DockGhostFold> => {
  const known = new Set(was.map((fold) => `${fold.key}>${fold.into}`));
  return dockFoldedOf({ boxes, groups }).filter((fold) => !known.has(`${fold.key}>${fold.into}`));
};
