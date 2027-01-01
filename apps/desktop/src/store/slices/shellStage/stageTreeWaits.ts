import { paneLeavesOf, type PaneNode } from '@goodboy/ui';
import { stagePlaceIdOf } from './stagePlaceIdOf';

type Params = {
  readonly tree: PaneNode | null;
  readonly viewId: string;
};

export const stageTreeWaits = ({ tree, viewId }: Params): boolean => {
  const ids = paneLeavesOf({ tree }).map(({ id }) => id);
  return (
    ids.length > 0 &&
    !ids.includes(viewId) &&
    (stagePlaceIdOf({ id: viewId }) !== null || ids.every((id) => stagePlaceIdOf({ id }) !== null))
  );
};
