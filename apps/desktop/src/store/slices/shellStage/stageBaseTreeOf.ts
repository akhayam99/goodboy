import type { PaneNode } from '@goodboy/ui';
import { stageTreeWaits } from './stageTreeWaits';
import { stageTreeWithSolo } from './stageTreeWithSolo';

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string;
  readonly apartId?: string | null;
};

export const stageBaseTreeOf = ({ tree, anchorId, apartId = null }: Params): PaneNode => {
  const shown = stageTreeWithSolo({ tree, soloId: anchorId });
  return shown === null || stageTreeWaits({ tree: shown, viewId: anchorId, apartId })
    ? { kind: 'leaf', id: anchorId }
    : shown;
};
