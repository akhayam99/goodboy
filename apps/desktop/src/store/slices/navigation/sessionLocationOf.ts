import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { captureLocation } from './captureLocation';
import type { Location } from './types';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

export const sessionLocationOf = ({ state, sessionId }: Params): Location =>
  captureLocation({
    state: state.currentSessionId === sessionId ? state : { ...state, currentSessionId: sessionId },
  });
