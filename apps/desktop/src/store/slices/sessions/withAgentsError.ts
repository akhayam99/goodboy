import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../types';

type Params = {
  readonly errors: AppState['sessionAgentsError'];
  readonly sessionId: SessionId;
  readonly error: string | null;
};

export const withAgentsError = ({
  errors,
  sessionId,
  error,
}: Params): AppState['sessionAgentsError'] => {
  if (error !== null) {
    return { ...errors, [sessionId]: error };
  }
  if (errors[sessionId] === undefined) {
    return errors;
  }
  const next = { ...errors };
  Reflect.deleteProperty(next, sessionId);
  return next;
};
