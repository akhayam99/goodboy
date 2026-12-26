import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { areWordsSaid } from '../areWordsSaid';
import { sessionLabelOf } from './sessionLabelOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly said: string;
};

export const isSessionMeant = ({ state, sessionId, said }: Params): boolean => {
  const isOnScreen = state.currentSessionId === sessionId && state.appStudio === null;
  return isOnScreen || areWordsSaid({ text: sessionLabelOf({ state, sessionId }), said });
};
