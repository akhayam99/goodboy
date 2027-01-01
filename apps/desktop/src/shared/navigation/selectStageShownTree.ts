import type { PaneNode } from '@goodboy/ui';
import { stagePlaceIdOf } from '../../store/slices/shellStage/stagePlaceIdOf';
import { stageTreeWithoutClosed } from '../../store/slices/shellStage/stageTreeWithoutClosed';
import type { StageAddress } from './stageAddress';
import { selectStageBaseTree } from './selectStageBaseTree';
import { selectStageViewIds } from './selectStageViewIds';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress;
};

export const selectStageShownTree = ({ state }: Params): PaneNode | null => {
  const key = stageViewKeyOf({ state });
  const isElsewhere =
    key !== null &&
    stagePlaceIdOf({ id: key }) !== null &&
    selectStageViewIds({ state }).length === 0;
  return isElsewhere
    ? null
    : stageTreeWithoutClosed({
        tree: selectStageBaseTree({ state }),
        openKeys: state.drawerGrid?.stage?.keys ?? [],
      });
};
