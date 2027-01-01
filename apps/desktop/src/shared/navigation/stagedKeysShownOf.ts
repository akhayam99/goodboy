import { isDockHostKind } from '../../store/slices/navigation/isDockHostKind';
import type { StageAddress } from './stageAddress';
import { selectStageViewIds } from './selectStageViewIds';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress;
};

const NONE: ReadonlyArray<string> = [];

export const stagedKeysShownOf = ({ state }: Params): ReadonlyArray<string> => {
  if (isDockHostKind({ kind: state.appStudio?.kind ?? null })) {
    return NONE;
  }
  const hasCell =
    state.currentSessionId !== null ||
    (stageViewKeyOf({ state }) !== null && selectStageViewIds({ state }).length > 0);
  return hasCell ? (state.drawerGrid?.stage?.keys ?? NONE) : NONE;
};
