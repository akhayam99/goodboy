import { getLatestAutoDelegationOfChild } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';

type Params = Readonly<{
  agentId: AgentId;
}>;

export const isLeadChild = async ({ agentId }: Params): Promise<boolean> => {
  const delegation = await getLatestAutoDelegationOfChild({
    db: tauriDatabase,
    childAgentId: agentId,
  });
  return delegation != null;
};
