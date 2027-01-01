import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { selectStageSessionIds } from './selectStageSessionIds';
import { closeStageSession } from './closeStageSession';

type Params = {
  readonly sessionId: SessionId;
};

export const closeSessionCell = ({ sessionId }: Params): void => {
  const state = useAppStore.getState();
  const shown = selectStageSessionIds({ state });
  if (shown.length > 1 && shown.includes(sessionId)) {
    void closeStageSession({ sessionId });
    return;
  }
  state.closeSession({ sessionId });
};
