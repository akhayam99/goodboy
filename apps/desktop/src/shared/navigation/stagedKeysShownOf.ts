import { stageTreeWaits } from '../../store/slices/shellStage/stageTreeWaits';
import type { StageAddress } from './stageAddress';
import { selectStageBaseTree } from './selectStageBaseTree';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress;
};

const NONE: ReadonlyArray<string> = [];

export const stagedKeysShownOf = ({ state }: Params): ReadonlyArray<string> => {
  const key = stageViewKeyOf({ state });
  const hasCell =
    key !== null &&
    !stageTreeWaits({
      tree: selectStageBaseTree({ state }),
      viewId: key,
      apartId: state.shellStageApart,
    });
  return hasCell ? (state.drawerGrid?.stage?.keys ?? NONE) : NONE;
};
