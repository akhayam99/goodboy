import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const sessionLimitTextOf = ({ state, sessionId }: Params): string => {
  const cap = state.sessionBudgets[sessionId]?.softCapUsd;
  return cap === undefined ? 'none' : cap.toFixed(2);
};
