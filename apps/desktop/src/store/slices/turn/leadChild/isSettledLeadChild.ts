import { getLatestAutoDelegationOfChild, listAutoAttemptsOfDelegation } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';

type Params = Readonly<{
  agentId: AgentId | undefined;
}>;

export const isSettledLeadChild = async ({ agentId }: Params): Promise<boolean> => {
  if (agentId === undefined) {
    return false;
  }
  const delegation = await getLatestAutoDelegationOfChild({
    db: tauriDatabase,
    childAgentId: agentId,
  });
  if (delegation == null) {
    return false;
  }
  const attempts = await listAutoAttemptsOfDelegation({
    db: tauriDatabase,
    delegationId: delegation.id,
  });
  return attempts.every((attempt) => attempt.state === 'ended');
};
