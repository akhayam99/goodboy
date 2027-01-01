import { paneMinWidthOf } from '@goodboy/ui';
import type { AppState } from '../../store/types';
import { selectIsGridShown } from './selectIsGridShown';
import { selectStageViewTree } from './selectStageViewTree';
import type { StageAddress } from './stageAddress';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'shellStageMaximized'>;
};

export const selectStageMinWidth = ({ state }: Params): number => {
  const workspaceId = state.currentWorkspaceId;
  const key = stageViewKeyOf({ state });
  if (workspaceId === null || key === null) {
    return 0;
  }
  const tree = selectStageViewTree({ state });
  const isShown =
    selectIsGridShown({ state }) && (state.shellStageMaximized[workspaceId] ?? null) === null;
  return isShown ? paneMinWidthOf({ tree }) : 0;
};
