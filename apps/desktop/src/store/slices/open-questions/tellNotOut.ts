import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { isReportedError } from '../notifications/reportedError';
import type { SentTurn } from './sendOutTurn';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly title: string;
  readonly sent: SentTurn;
  readonly coalesceKey: string;
};

export const tellNotOut = ({ get, sessionId, title, sent, coalesceKey }: Params): void => {
  if (sent.isOut || isReportedError(sent.cause)) {
    return;
  }
  if (sent.wasThrown) {
    void get().reportError({ recovery: CHECK_STATE, title, error: sent.cause, sessionId });
    return;
  }
  void get().emitNotification({
    kind: 'error',
    severity: 'warning',
    title,
    body: formatError(sent.cause),
    sessionId,
    coalesceKey,
  });
};
