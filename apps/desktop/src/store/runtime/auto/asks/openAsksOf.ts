import { listAutoAttemptsOfDelegation, type AutoDelegation, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { isAskTakenOver } from './isAskTakenOver';

export type OpenAsksOfParams = Readonly<{
  ctx: AgentVerbContext;
  tree: Pick<AutoTree, 'sessionId' | 'generation'>;
  delegation: AutoDelegation;
  delegations: ReadonlyArray<AutoDelegation>;
}>;

const NO_ASKS: ReadonlyArray<string> = [];

export const openAsksOf = async ({
  ctx,
  tree,
  delegation,
  delegations,
}: OpenAsksOfParams): Promise<ReadonlyArray<string>> => {
  if (
    delegation.generation !== tree.generation ||
    delegation.reviseOf !== null ||
    delegation.outcome === 'stopped' ||
    isAskTakenOver({ delegation, delegations })
  ) {
    return NO_ASKS;
  }
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const latest = attempts.at(-1);
  if (latest === undefined || latest.state !== 'ended' || latest.runId === null) {
    return NO_ASKS;
  }
  return ctx.ports.readRunAsks({
    sessionId: tree.sessionId,
    agentId: delegation.childAgentId,
    runId: latest.runId,
  });
};
