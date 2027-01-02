import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { closeStageView } from './closeStageView';
import { selectStageTree } from './selectStageTree';
import { selectStageViewIds } from './selectStageViewIds';

type Params = {
  readonly sessionId: SessionId;
};

export const closeStageSession = async ({ sessionId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const isAlone =
    state.currentSessionId === sessionId &&
    selectStageViewIds({ state }).every((id) => id === sessionId);
  if (state.currentWorkspaceId === null || selectStageTree({ state }) === null || isAlone) {
    state.closeSession({ sessionId });
    return;
  }
  await closeStageView({ viewId: sessionId });
};
