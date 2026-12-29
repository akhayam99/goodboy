import { autoJobOfName } from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { noteDeniedAsks } from './noteDeniedAsks';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: Pick<AutoDelegation, 'role' | 'childAgentId'>;
};

export const refuseHopelessAsks = async ({ ctx, tree, delegation }: Params): Promise<void> => {
  const denied = ctx.ports.retireAsks({
    sessionId: tree.sessionId,
    agentId: delegation.childAgentId,
    job: autoJobOfName({ name: delegation.role }),
    isHopelessOnly: true,
  });
  await noteDeniedAsks({ ctx, tree, delegation, denied, isAtOnce: true });
};
