import { AUTO_BLOCK_TEXT, autoRemainingForGates, turnGate } from '@goodboy/core/auto';
import {
  autoTreePhaseStatement,
  getAutoTree,
  readAutoTreeSpend,
  type AutoPhase,
  type AutoTree,
  type Statement,
} from '@goodboy/db';
import { resumePhaseOf } from './resumePhaseOf';
import type { AgentVerbContext } from '../verbContext';

export type RetryBlockedTreeParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
}>;

export type RetryBlockedTreeOutcome =
  | Readonly<{ kind: 'retried'; phase: AutoPhase }>
  | Readonly<{ kind: 'refused'; message: string }>
  | Readonly<{ kind: 'idle'; reason: 'not_owner' | 'no_tree' | 'not_blocked' | 'lost_race' }>;

const ABORT_PHASE = 'retry_phase';

export const retryBlockedTree = async ({
  ctx,
  treeId,
}: RetryBlockedTreeParams): Promise<RetryBlockedTreeOutcome> => {
  const isOwner = await ctx.scheduler.claim({ treeId });
  if (!isOwner) {
    return { kind: 'idle', reason: 'not_owner' };
  }
  const tree = await getAutoTree({ db: ctx.db, treeId });
  if (tree === null) {
    return { kind: 'idle', reason: 'no_tree' };
  }
  if (tree.phase !== 'blocked' || tree.stopState !== 'none') {
    return { kind: 'idle', reason: 'not_blocked' };
  }
  const nowMs = ctx.now();
  const spend = await readAutoTreeSpend({ db: ctx.db, treeId });
  const gate = turnGate({
    noProgressStreak: 0,
    remainingUsd: autoRemainingForGates({ spend }),
  });
  if (gate !== null) {
    return { kind: 'refused', message: AUTO_BLOCK_TEXT[gate] };
  }
  const phase = await resumePhaseOf({ ctx, tree });
  const statements: Statement[] = [
    autoTreePhaseStatement({
      treeId,
      ownerId: ctx.scheduler.ownerId,
      nowMs,
      expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: ['blocked'] },
      to: phase,
      patch: { blockedReason: null, noProgressStreak: 0 },
      abortCode: ABORT_PHASE,
    }),
    {
      sql: `UPDATE auto_outbox SET payload_json = json_set(payload_json, '$.isAcknowledged', json('true'))
        WHERE tree_id = ? AND state = 'pending' AND kind = 'refusal'`,
      params: [treeId],
    },
    {
      sql: `UPDATE auto_outbox SET payload_json = json_remove(payload_json, '$.isOverWindow')
        WHERE tree_id = ? AND state = 'pending'
          AND json_extract(payload_json, '$.isOverWindow') IS NOT NULL`,
      params: [treeId],
    },
  ];
  const result = await ctx.db.transaction({ statements });
  if (result.status !== 'committed') {
    return { kind: 'idle', reason: 'lost_race' };
  }
  return { kind: 'retried', phase };
};
