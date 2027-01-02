import type { PaneNode } from '@goodboy/ui';
import { stageTreeWaits } from '../../store/slices/shellStage/stageTreeWaits';
import { stageTreeWithoutClosed } from '../../store/slices/shellStage/stageTreeWithoutClosed';
import type { StageAddress } from './stageAddress';
import { selectStageBaseTree } from './selectStageBaseTree';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress;
};

export const selectStageShownTree = ({ state }: Params): PaneNode | null => {
  const key = stageViewKeyOf({ state });
  const tree = selectStageBaseTree({ state });
  return key !== null && stageTreeWaits({ tree, viewId: key, apartId: state.shellStageApart })
    ? null
    : stageTreeWithoutClosed({ tree, shownKeys: state.drawerGrid?.stage?.keys ?? [] });
};
