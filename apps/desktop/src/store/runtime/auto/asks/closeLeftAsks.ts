import { autoJobOfName } from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: Pick<AutoTree, 'sessionId'>;
  readonly delegation: Pick<AutoDelegation, 'role' | 'childAgentId'>;
};

export const closeLeftAsks = ({ ctx, tree, delegation }: Params): void => {
  ctx.ports.retireAsks({
    sessionId: tree.sessionId,
    agentId: delegation.childAgentId,
    job: autoJobOfName({ name: delegation.role }),
  });
};
