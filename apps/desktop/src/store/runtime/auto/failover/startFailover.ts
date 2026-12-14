import { AUTO_DELEGATION_DEADLINE_MINUTES } from '@goodboy/core/auto';
import {
  autoCountRunSlotAttemptStatement,
  autoKeepRunSlotStatement,
  endAutoAttemptStatement,
  insertAutoAttemptStatement,
  insertAutoReservationStatement,
  reconcileAutoReservationStatement,
  type AutoAttempt,
  type AutoJsonObject,
  type Database,
} from '@goodboy/db';
import { brandId, type AutoAttemptId, type AutoReservationId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';

export const FAILOVER_END_REASON = 'provider_failover';

export type StartFailoverParams = Readonly<{
  db: Database;
  ownerId: string;
  nowMs: number;
  attempt: AutoAttempt;
  generation: number;
  nextAttemptId: AutoAttemptId;
  baseline: AutoJsonObject;
  costUsd: number | null;
  resultSnapshot: unknown;
}>;

const ABORT_ATTEMPT = 'failover_attempt';
const ABORT_RESERVATION = 'failover_reservation';
const ABORT_DELEGATION = 'failover_delegation';
const ABORT_TREE = 'failover_tree';

export const startFailover = async ({
  db,
  ownerId,
  nowMs,
  attempt,
  generation,
  nextAttemptId,
  baseline,
  costUsd,
  resultSnapshot,
}: StartFailoverParams): Promise<boolean> => {
  const outcome = await db.transaction({
    statements: [
      endAutoAttemptStatement({
        attemptId: attempt.id,
        generation,
        outcome: 'failed',
        endReason: FAILOVER_END_REASON,
        resultSnapshot,
        nowMs,
        abortCode: ABORT_ATTEMPT,
      }),
      reconcileAutoReservationStatement({
        treeId: attempt.treeId,
        ownerKind: 'attempt',
        ownerId: attempt.id,
        costUsd,
        nowMs,
        abortCode: ABORT_RESERVATION,
      }),
      autoKeepRunSlotStatement({
        delegationId: attempt.delegationId,
        generation,
        deadlineAt: nowMs + AUTO_DELEGATION_DEADLINE_MINUTES * 60_000,
        abortCode: ABORT_DELEGATION,
      }),
      autoCountRunSlotAttemptStatement({
        treeId: attempt.treeId,
        ownerId,
        generation,
        nowMs,
        abortCode: ABORT_TREE,
      }),
      insertAutoAttemptStatement({
        id: nextAttemptId,
        delegationId: attempt.delegationId,
        treeId: attempt.treeId,
        generation,
        baseline,
        writeSet: isRecord(attempt.writeSet) ? attempt.writeSet : null,
        launchSnapshot: isRecord(attempt.launchSnapshot) ? attempt.launchSnapshot : null,
        nowMs,
      }),
      insertAutoReservationStatement({
        id: brandId<AutoReservationId>({ value: `reservation-${nextAttemptId}` }),
        treeId: attempt.treeId,
        ownerKind: 'attempt',
        ownerId: nextAttemptId,
        reservedUsd: 0,
        nowMs,
      }),
    ],
  });
  return outcome.status === 'committed';
};
