import { paneMinWidthOf } from '@goodboy/ui';
import type { AppState } from '../../store/types';
import { selectStageSessionIds } from './selectStageSessionIds';
import { selectStageViewTree } from './selectStageViewTree';

type Params = {
  readonly state: Pick<
    AppState,
    'shellStage' | 'currentWorkspaceId' | 'currentSessionId' | 'drawerGrid' | 'shellStageMaximized'
  >;
};

export const selectStageMinWidth = ({ state }: Params): number => {
  const { currentWorkspaceId: workspaceId, currentSessionId: sessionId } = state;
  if (workspaceId === null || sessionId === null) {
    return 0;
  }
  const tree = selectStageViewTree({ state });
  const isShown =
    tree !== null &&
    selectStageSessionIds({ state }).length > 1 &&
    state.shellStageMaximized[workspaceId] !== sessionId;
  return isShown ? paneMinWidthOf({ tree }) : 0;
};
