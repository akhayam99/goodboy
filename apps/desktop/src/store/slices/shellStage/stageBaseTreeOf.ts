import { paneLeavesOf, type PaneNode } from '@goodboy/ui';
import { stagePlaceIdOf } from './stagePlaceIdOf';
import { stageTreeWithSolo } from './stageTreeWithSolo';

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string;
};

export const stageBaseTreeOf = ({ tree, anchorId }: Params): PaneNode => {
  const shown = stageTreeWithSolo({ tree, soloId: anchorId });
  const isElsewhere =
    stagePlaceIdOf({ id: anchorId }) !== null &&
    !paneLeavesOf({ tree: shown }).some(({ id }) => id === anchorId);
  return shown === null || isElsewhere ? { kind: 'leaf', id: anchorId } : shown;
};
