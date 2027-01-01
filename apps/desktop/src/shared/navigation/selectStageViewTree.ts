import type { PaneNode } from '@goodboy/ui';
import type { StageAddress } from './stageAddress';
import { selectStageTree } from './selectStageTree';
import { stagedKeysShownOf } from './stagedKeysShownOf';
import { stageTreeViewOf } from './stageTreeViewOf';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress;
};

export const selectStageViewTree = ({ state }: Params): PaneNode | null =>
  stageTreeViewOf({
    tree: selectStageTree({ state }),
    soloId: stageViewKeyOf({ state }),
    staged: stagedKeysShownOf({ state }),
  });
