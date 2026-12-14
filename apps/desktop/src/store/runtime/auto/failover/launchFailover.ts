import type { AutoDelegationRole } from '@goodboy/core/auto';
import { isProviderUsable } from '@goodboy/core/providers';
import {
  mergeAutoAttemptBaselineStatement,
  patchLiveAutoDelegationRoutingStatement,
  type AutoAttempt,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { PROVIDER_IDS } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';
import { askedEffortOf } from '../childRouting/askedEffortOf';
import { inputRefsOf } from '../childRouting/inputRefsOf';
import { routingPickOf } from '../childRouting/routingPickOf';
import { writerFamilyOf } from '../childRouting/writerFamilyOf';
import type { AgentVerbContext } from '../verbContext';
import type { FailoverInfo } from './failoverOf';
import { failoverLineOf } from './failoverLineOf';
import { signInAskOf } from './signInAskOf';

export type FailoverLaunch =
  Readonly<{ kind: 'go'; delegation: AutoDelegation }> | Readonly<{ kind: 'wait' }>;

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
  const outcome = await ctx.ports.resolveRouting({
    sessionId: tree.sessionId,
    role,
    fields: {
      effort: askedEffortOf({ routing }),
      taskType: textFieldOf({ source: delegation.request, key: 'taskType' }) ?? undefined,
      difficulty:
        textFieldOf({ source: routing, key: 'weight' }) ??
        textFieldOf({ source: delegation.request, key: 'difficulty' }) ??
        undefined,
    },
    promptText: textFieldOf({ source: delegation.request, key: 'task' }) ?? '',
    writerFamily: await writerFamilyOf({
      ctx,
      tree,
      role,
      inputs: inputRefsOf({ delegation }),
    }),
    failedStarts: [failover.from],
  });
  const target =
    outcome.kind === 'ready' ? PROVIDER_IDS.find((id) => id === outcome.provider) : undefined;
  if (outcome.kind !== 'ready' || target === undefined || target === failover.from) {
    return null;
  }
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
  const patch = patchLiveAutoDelegationRoutingStatement({
    delegationId: delegation.id,
    generation: tree.generation,
    routing: next,
  });
  const written = await ctx.db.execute(patch.sql, patch.params);
  return written.rowsAffected > 0 ? { ...delegation, routing: next } : null;
};

const FAILOVER_RECHECK_MS = 15_000;

const waitForProvider = async ({ ctx, tree, attempt, failover, role }: Params) => {
  const merge = mergeAutoAttemptBaselineStatement({
    attemptId: attempt.id,
    patch: {
      failover: { ...failover, isAsked: true, nextCheckAt: ctx.now() + FAILOVER_RECHECK_MS },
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
  if (
    isProviderUsable({ state: ctx.ports.readProviderAvailability({ provider: failover.from }) })
  ) {
    return { kind: 'go', delegation };
  }
  await waitForProvider(params);
  return { kind: 'wait' };
};
