import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { selectStageSessionIds } from '../../store/slices/shellStage/selectStageSessionIds';
import { closeStageSession } from './closeStageSession';

type Params = {
  readonly sessionId: SessionId;
};

export const closeSessionCell = ({ sessionId }: Params): void => {
  const state = useAppStore.getState();
  if (selectStageSessionIds({ state }).includes(sessionId)) {
    void closeStageSession({ sessionId });
    return;
  }
  state.closeSession({ sessionId });
};
