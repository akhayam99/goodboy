import { getAutoTreeByRootAgent, listAutoDelegations } from '@goodboy/db';
import type { AgentId, ProviderId, SessionId } from '@goodboy/types';
import { chatRoomOf } from '../../../../features/session/chatRoomOf';
import { tauriDatabase } from '../../../../shared/lib/db';
import { lastTurnTokensOf } from '../contextLoad/lastTurnTokensOf';
import type { GetFn } from '../types';
import { LEAD_SESSION_RENEWAL } from './LEAD_SESSION_RENEWAL';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly provider: ProviderId;
  readonly model: string;
};

export const isSessionRenewalDue = async ({
  get,
  sessionId,
  agentId,
  provider,
  model,
}: Params): Promise<boolean> => {
  const held = lastTurnTokensOf({
    telemetry: get().sessionTelemetry[sessionId] ?? [],
    runIds: get().agentRunHistory[agentId] ?? [],
    provider,
  });
  const room = chatRoomOf({ model, tokens: held });
  if (!LEAD_SESSION_RENEWAL.isOn || held === null || room === null) {
    return false;
  }
  if (held < Math.min(LEAD_SESSION_RENEWAL.tokens, room * LEAD_SESSION_RENEWAL.share)) {
    return false;
  }
  const tree = await getAutoTreeByRootAgent({ db: tauriDatabase, rootAgentId: agentId });
  if (tree === null) {
    return false;
  }
  const delegations = await listAutoDelegations({ db: tauriDatabase, treeId: tree.id });
  return delegations.every((delegation) => delegation.state === 'settled');
};
