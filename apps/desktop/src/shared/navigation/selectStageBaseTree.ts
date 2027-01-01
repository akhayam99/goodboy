import type { PaneNode } from '@goodboy/ui';
import { stageTreeWithSolo } from '../../store/slices/shellStage/stageTreeWithSolo';
import type { StageAddress } from './stageAddress';
import { selectStageTree } from './selectStageTree';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: Omit<StageAddress, 'drawerGrid' | 'appStudio'>;
};

export const selectStageBaseTree = ({ state }: Params): PaneNode | null =>
  stageTreeWithSolo({ tree: selectStageTree({ state }), soloId: stageViewKeyOf({ state }) });
