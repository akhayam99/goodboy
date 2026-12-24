import {
  insertAutoAttemptStatement,
  insertAutoReservationStatement,
  listAutoAttemptsOfDelegation,
  type AutoDelegation,
  type Statement,
} from '@goodboy/db';
import { brandId, type AutoAttemptId, type AutoReservationId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  delegation: AutoDelegation;
  nowMs: number;
}>;

export const nextAttemptStatementsOf = async ({
  ctx,
  delegation,
  nowMs,
}: Params): Promise<ReadonlyArray<Statement>> => {
  const attempts = await listAutoAttemptsOfDelegation({
    db: ctx.db,
    delegationId: delegation.id,
  });
  if (attempts.length === 0) {
    return [];
  }
  const id = brandId<AutoAttemptId>({ value: ctx.ports.newId() });
  return [
    insertAutoAttemptStatement({
      id,
      delegationId: delegation.id,
      treeId: delegation.treeId,
      generation: delegation.generation,
      baseline: null,
      writeSet: null,
      nowMs,
    }),
    insertAutoReservationStatement({
      id: brandId<AutoReservationId>({ value: `reservation-${id}` }),
      treeId: delegation.treeId,
      ownerKind: 'attempt',
      ownerId: id,
      reservedUsd: 0,
      nowMs,
    }),
  ];
};
