import type { SessionId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { isReportedError } from '../notifications/reportedError';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly failure: unknown;
};

const TITLE = 'The agent failed after it got your answers';

export const tellFailedAfterStart = ({ get, sessionId, failure }: Params): void => {
  if (failure === null || isReportedError(failure)) {
    return;
  }
  void get().reportError({ recovery: CHECK_STATE, title: TITLE, error: failure, sessionId });
};
