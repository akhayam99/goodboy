import { pullRequestOfResult } from '@goodboy/core/auto';
import {
  AUTO_OWNER_GUARD_SQL,
  autoOwnerGuardParams,
  getAutoDelegation,
  listAutoDelegations,
  type AutoDelegation,
  type GuardedStatement,
} from '@goodboy/db';
import { brandId, type AutoDelegationId, type SessionId } from '@goodboy/types';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import { publishQueue } from '../publishQueue';
import type { AgentVerbContext } from '../verbContext';
import { bumpTreeStatement } from './bumpTreeStatement';
import { isStatementsWritten } from './isStatementsWritten';
import { latestMergeOf } from './latestMergeOf';
import { pullRequestRecordStatement } from './pullRequestRecordStatement';
import { AUTO_MERGE_ON } from './runAutoMergeNoteOf';
import { MERGE_SAID_NO } from './runMergeResultOf';

const ABORT_TREE = 'merge_tree';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly delegationId: AutoDelegationId;
  readonly sha: string;
  readonly answer: AskAnswer;
};

type LiveParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
};

const liveTreeGuard = ({ ctx, delegation }: LiveParams): GuardedStatement => ({
  sql: `SELECT 1 FROM auto_trees
    WHERE id = ? AND generation = ? AND stop_state = 'none'
      AND phase NOT IN ('stopping', 'stopped', 'finished') AND ${AUTO_OWNER_GUARD_SQL}`,
  params: [
    delegation.treeId,
    delegation.generation,
    ...autoOwnerGuardParams({ ownerId: ctx.scheduler.ownerId, nowMs: ctx.now() }),
  ],
  abortWhen: 'noRows',
  abortCode: ABORT_TREE,
});

const settleMerge = async ({
  ctx,
  delegationId,
  sha,
  answer,
}: Params): Promise<AskAnswerResult> => {
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId });
  const record = delegation === null ? null : pullRequestOfResult({ result: delegation.result });
  const sessionId = delegation?.target['sessionId'];
  if (
    delegation === null ||
    record === null ||
    record.number === null ||
    record.merge?.state !== 'asked' ||
    record.merge.sha !== sha ||
    typeof sessionId !== 'string'
  ) {
    return 'settled';
  }
  const { merge, mountId, number } = record;
  const latest = latestMergeOf({
    delegations: await listAutoDelegations({ db: ctx.db, treeId: delegation.treeId }),
    mountId,
    number,
  });
  const isOpen =
    latest?.delegation.id === delegation.id &&
    (await isStatementsWritten({ ctx, statements: [liveTreeGuard({ ctx, delegation })] }));
  if (!isOpen) {
    return 'settled';
  }
  if (answer === 'allow') {
    const outcome = await ctx.ports.turnOnAutoMerge({
      sessionId: brandId<SessionId>({ value: sessionId }),
      mountId,
      number,
      method: merge.method,
      sha: merge.sha,
    });
    if (outcome.kind === 'off') {
      throw new Error(outcome.message);
    }
  }
  const isSaved = await isStatementsWritten({
    ctx,
    statements: [
      pullRequestRecordStatement({
        delegation,
        record: {
          ...record,
          message: answer === 'allow' ? AUTO_MERGE_ON : MERGE_SAID_NO,
          merge: { ...merge, state: answer === 'allow' ? 'on' : 'declined' },
        },
        fromState: 'opened',
        fromMerge: 'asked',
      }),
      bumpTreeStatement({ delegation, nowMs: ctx.now() }),
    ],
  });
  if (isSaved) {
    return answer === 'allow' ? 'allowed' : 'declined';
  }
  if (answer === 'allow') {
    throw new Error(
      `Auto-merge is on for #${number}, but that could not be saved, so the chat still asks.`,
    );
  }
  return 'settled';
};

export const answerMerge = async ({
  ctx,
  delegationId,
  sha,
  answer,
}: Params): Promise<AskAnswerResult> => {
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId });
  const worktreePath = delegation?.target['worktreePath'];
  return publishQueue.run({
    key: typeof worktreePath === 'string' ? worktreePath : delegationId,
    task: () => settleMerge({ ctx, delegationId, sha, answer }),
  });
};
