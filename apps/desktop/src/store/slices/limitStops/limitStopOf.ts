import type { StoredLimitContinuation } from '@goodboy/types';
import { providerIdOf } from '../../../shared/utils/providerIdOf';
import { readLimitStopPayload } from './readLimitStopPayload';
import type { LimitStop } from './state';

type Params = {
  readonly row: StoredLimitContinuation;
};

export const limitStopOf = ({ row }: Params): LimitStop | null => {
  const provider = providerIdOf({ value: row.provider });
  const payload = readLimitStopPayload({ payload: row.payload });
  if (provider === null || payload === null) {
    return null;
  }
  return {
    runId: row.id,
    agentId: row.agentId,
    sessionId: row.sessionId,
    provider,
    resetAtMs: row.resetAtMs,
    isScheduled: row.state === 'scheduled',
    ...payload,
  };
};
