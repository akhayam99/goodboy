import { MODEL_REFUSAL, type AutoDelegationRole } from '@goodboy/core/auto';
import { isProviderUsable } from '@goodboy/core/providers';
import {
  mergeAutoAttemptBaselineStatement,
  moveLiveAutoDelegation,
  type AutoAttempt,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { NAMES } from '../../../../shared/utils/names';
import { routingPickOf } from '../childRouting/routingPickOf';
import type { AgentVerbContext } from '../verbContext';
import type { FailoverInfo } from './failoverOf';
import { failoverLineOf } from './failoverLineOf';
import { failoverPickOf } from './failoverPickOf';
import { signInAskOf } from './signInAskOf';

export type FailoverLaunch =
  | Readonly<{ kind: 'go'; delegation: AutoDelegation }>
  | Readonly<{ kind: 'wait' }>
  | Readonly<{ kind: 'refused' }>;

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  delegation: AutoDelegation;
  attempt: AutoAttempt;
  failover: FailoverInfo;
  role: AutoDelegationRole;
}>;

type MoveParams = Params;

const movedDelegationOf = async ({
  ctx,
  tree,
  delegation,
  failover,
  role,
}: MoveParams): Promise<AutoDelegation | null> => {
  const { routing } = delegation;
  const pick = await failoverPickOf({ ctx, tree, delegation, from: failover.from, role });
  if (pick === null) {
    return null;
  }
  const { outcome, target } = pick;
  const earlier = Array.isArray(routing['failovers']) ? routing['failovers'] : [];
  const line = failoverLineOf({
    roleLabel: NAMES.role[role],
    from: failover.from,
    to: target,
    failure: failover.failure,
  });
  const next = {
    ...routing,
    ...routingPickOf({ outcome }),
    failovers: [...earlier, line],
  };
  const isMoved = await moveLiveAutoDelegation({
    db: ctx.db,
    delegationId: delegation.id,
    generation: tree.generation,
    routing: next,
    childAgentId: delegation.childAgentId,
    provider: outcome.provider,
    model: outcome.model,
    effort: outcome.effort,
  });
  if (!isMoved) {
    return null;
  }
  const moved = { ...delegation, routing: next };
  ctx.ports.noteAgentMoved({ sessionId: tree.sessionId, delegation: moved });
  return moved;
};

const waitForProvider = async ({ ctx, tree, attempt, failover, role }: Params) => {
  const merge = mergeAutoAttemptBaselineStatement({
    attemptId: attempt.id,
    patch: {
      failover: { ...failover, isAsked: true },
    },
  });
  await ctx.db.execute(merge.sql, merge.params);
  if (failover.isAsked) {
    return;
  }
  const state = ctx.ports.readProviderAvailability({ provider: failover.from });
  const ask = signInAskOf({ roleLabel: NAMES.role[role], provider: failover.from, state });
  ctx.ports.askToSignIn({
    sessionId: tree.sessionId,
    provider: failover.from,
    title: ask.title,
    body: ask.body,
  });
};

export const launchFailover = async ({
  ctx,
  tree,
  delegation,
  attempt,
  failover,
  role,
}: Params): Promise<FailoverLaunch> => {
  const params = { ctx, tree, delegation, attempt, failover, role };
  if (!failover.isHeld) {
    const moved = await movedDelegationOf(params);
    if (moved !== null) {
      return { kind: 'go', delegation: moved };
    }
  }
  if (failover.failure === MODEL_REFUSAL) {
    return { kind: 'refused' };
  }
  if (
    isProviderUsable({ state: ctx.ports.readProviderAvailability({ provider: failover.from }) })
  ) {
    return { kind: 'go', delegation };
  }
  await waitForProvider(params);
  return { kind: 'wait' };
};
