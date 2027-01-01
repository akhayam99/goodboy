import { isDockHostKind } from '../../store/slices/navigation/isDockHostKind';
import { stageTreeWaits } from '../../store/slices/shellStage/stageTreeWaits';
import type { StageAddress } from './stageAddress';
import { selectStageBaseTree } from './selectStageBaseTree';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress;
};

const NONE: ReadonlyArray<string> = [];

export const stagedKeysShownOf = ({ state }: Params): ReadonlyArray<string> => {
  if (isDockHostKind({ kind: state.appStudio?.kind ?? null })) {
    return NONE;
  }
  const key = stageViewKeyOf({ state });
  const hasCell =
    key !== null && !stageTreeWaits({ tree: selectStageBaseTree({ state }), viewId: key });
  return hasCell ? (state.drawerGrid?.stage?.keys ?? NONE) : NONE;
};
