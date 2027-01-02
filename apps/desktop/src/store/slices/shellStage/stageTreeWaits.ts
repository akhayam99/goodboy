import { paneLeavesOf, type PaneNode } from '@goodboy/ui';
import { stagePlaceIdOf } from './stagePlaceIdOf';

type Params = {
  readonly tree: PaneNode | null;
  readonly viewId: string;
  readonly apartId?: string | null;
};

export const stageTreeWaits = ({ tree, viewId, apartId = null }: Params): boolean => {
  const ids = paneLeavesOf({ tree }).map(({ id }) => id);
  return (
    ids.length > 0 &&
    !ids.includes(viewId) &&
    (viewId === apartId ||
      stagePlaceIdOf({ id: viewId }) !== null ||
      ids.every((id) => stagePlaceIdOf({ id }) !== null))
  );
};
