import { failoverClassOf, failoverVerdictOf } from '@goodboy/core/auto';
import {
  listAutoAttemptsOfDelegation,
  readAgentPickRecord,
  type AutoAttempt,
  type AutoDelegation,
} from '@goodboy/db';
import { brandId, PROVIDER_IDS, type AutoAttemptId } from '@goodboy/types';
import { attemptEnvelope } from '../attemptEnvelope';
import type { ChildTurnEnded } from '../ports';
import type { AgentVerbContext } from '../verbContext';
import { failoverBaselineOf } from './failoverBaselineOf';
import { FAILOVER_END_REASON, startFailover } from './startFailover';
import { movesOf } from './movesOf';

const MAX_FAILOVER_ATTEMPTS = 6;

type LockParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
};

const isLockedOf = async ({ ctx, delegation }: LockParams): Promise<boolean> => {
  if (delegation.routing['source'] === 'pin') {
    return true;
  }
  const record = await readAgentPickRecord({ db: ctx.db, agentId: delegation.childAgentId });
  return record !== null && record.routingLock !== null && record.routingLock !== 'null';
};

export type TryFailoverParams = Readonly<{
  ctx: AgentVerbContext;
  ended: ChildTurnEnded;
  delegation: AutoDelegation;
  attempt: AutoAttempt;
  tail: string;
}>;

export const tryFailover = async ({
  ctx,
  ended,
  delegation,
  attempt,
  tail,
}: TryFailoverParams): Promise<boolean> => {
  const failure = failoverClassOf({ failure: ended.providerFailure });
  const provider = PROVIDER_IDS.find((candidate) => candidate === delegation.routing['provider']);
  if (
    failure === null ||
    provider === undefined ||
    ended.exit !== 'error' ||
    delegation.reviseOf !== null
  ) {
    return false;
  }
  ctx.ports.reportProviderFailure({ provider, failure });
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  if (
    attempts.filter((earlier) => earlier.endReason === FAILOVER_END_REASON).length >=
    MAX_FAILOVER_ATTEMPTS
  ) {
    return false;
  }
  const verdict = failoverVerdictOf({
    isLocked: await isLockedOf({ ctx, delegation }),
    moves: movesOf({ routing: delegation.routing }),
  });
  return startFailover({
    db: ctx.db,
    ownerId: ctx.scheduler.ownerId,
    nowMs: ctx.now(),
    attempt,
    generation: ended.generation,
    nextAttemptId: brandId<AutoAttemptId>({ value: ctx.ports.newId() }),
    baseline: failoverBaselineOf({
      baseline: attempt.baseline,
      from: provider,
      failure,
      tail,
      isHeld: verdict === 'hold',
    }),
    costUsd: ended.costUsd,
    resultSnapshot: {
      envelope: {
        ...attemptEnvelope({
          delegation,
          attempt,
          generation: ended.generation,
          exit: 'error',
          closing: null,
          costUsd: ended.costUsd,
          durationMs: ended.durationMs,
        }),
        outcome: 'failed',
        reason: FAILOVER_END_REASON,
      },
    },
  });
};
