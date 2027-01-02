import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { captureLocation } from './captureLocation';
import type { Location } from './types';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
};

const stateOnSession = ({ state, sessionId }: Params): AppState => {
  const seen: AppState = Object.create(state, { currentSessionId: { value: sessionId } });
  return seen;
};

export const sessionLocationOf = ({ state, sessionId }: Params): Location =>
  captureLocation({ state: stateOnSession({ state, sessionId }) });
