import { listAgentTurnSpanRoutes } from '@goodboy/db';
import type { AgentId, ProviderId, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import type { GetFn } from '../types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly provider: ProviderId;
};

export const hasRunOnOtherProvider = async ({
  get,
  sessionId,
  agentId,
  provider,
}: Params): Promise<boolean> => {
  const known = Object.values(get().runRouting[agentId] ?? {});
  if (known.some((run) => run.provider !== provider)) {
    return true;
  }
  const stored = await listAgentTurnSpanRoutes({ db: tauriDatabase, sessionId }).catch(
    (error: unknown) => {
      console.warn('reading which providers an agent ran on failed', error);
      return null;
    },
  );
  return (
    stored === null || stored.some((run) => run.agentId === agentId && run.provider !== provider)
  );
};
