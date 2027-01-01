import type { PaneNode } from '@goodboy/ui';
import { stageTreeWaits } from './stageTreeWaits';
import { stageTreeWithSolo } from './stageTreeWithSolo';

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string;
};

export const stageBaseTreeOf = ({ tree, anchorId }: Params): PaneNode => {
  const shown = stageTreeWithSolo({ tree, soloId: anchorId });
  return shown === null || stageTreeWaits({ tree: shown, viewId: anchorId })
    ? { kind: 'leaf', id: anchorId }
    : shown;
};
