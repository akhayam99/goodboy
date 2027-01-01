import {
  releaseAutoReservationStatement,
  settleAutoDelegationStatement,
  type AutoDelegation,
  type Statement,
} from '@goodboy/db';
import { brandId, type ArtifactId } from '@goodboy/types';
import { attemptEnvelope } from '../attemptEnvelope';

export type DeclineStatementsParams = Readonly<{
  delegation: AutoDelegation;
  reason: string;
  nowMs: number;
  abortCode: string;
}>;

export const declineStatementsOf = ({
  delegation,
  reason,
  nowMs,
  abortCode,
}: DeclineStatementsParams): ReadonlyArray<Statement> => {
  const artifactId = delegation.reviseOf;
  return [
    {
      sql: `SELECT 1 FROM auto_delegations
        WHERE id = ? AND generation = ? AND state = 'awaiting_confirm'`,
      params: [delegation.id, delegation.generation],
      abortWhen: 'noRows',
      abortCode,
    },
    settleAutoDelegationStatement({
      delegationId: delegation.id,
      generation: delegation.generation,
      outcome: 'stopped',
      reason,
      result: {
        ...attemptEnvelope({
          delegation,
          attempt: { id: delegation.firstAttemptId },
          generation: delegation.generation,
          exit: 'cancelled',
          closing: null,
          artifactPersistence: 'not_applicable',
          costUsd: null,
          turns: 0,
        }),
        reason,
      },
      nowMs,
      abortCode,
    }),
    releaseAutoReservationStatement({
      treeId: delegation.treeId,
      ownerKind: 'attempt',
      ownerId: delegation.firstAttemptId,
      reason,
      nowMs,
    }),
    ...(artifactId === null
      ? []
      : [
          {
            sql: `UPDATE auto_artifacts
              SET approval_state = 'needs_approval', open_revise_delegation_id = NULL, rev = rev + 1
              WHERE artifact_id = ? AND open_revise_delegation_id = ?`,
            params: [brandId<ArtifactId>({ value: artifactId }), delegation.id],
          },
        ]),
  ];
};
