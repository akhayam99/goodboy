import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isNamedApart } from '../isNamedApart';
import { sessionLabelOf } from './sessionLabelOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly goal: string;
  readonly said: string;
};

export const isSessionMeant = ({ state, sessionId, goal, said }: Params): boolean => {
  const isOnScreen = state.currentSessionId === sessionId && state.appStudio === null;
  return isOnScreen || isNamedApart({ name: sessionLabelOf({ state, sessionId }), goal, said });
};
