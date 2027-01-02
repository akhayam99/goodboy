import { publishOfResult, type ResultPublish } from '@goodboy/core/auto';
import { INTERRUPTED_PUSH_MESSAGE } from '@goodboy/core/auto/publish';
import {
  claimAutoAttemptPublishStatement,
  followAutoDelegationPublishStatement,
  getAutoAttempt,
  getAutoDelegation,
  settleAutoAttemptPublishStatement,
  type AutoAttempt,
  type AutoDelegation,
} from '@goodboy/db';
import { brandId, type AutoAttemptId, type SessionId } from '@goodboy/types';
import { executePublish } from '../executePublish';
import { holdingRuleOf } from '../level/holdingRuleOf';
import { readHoldingRules } from '../level/readHoldingRules';
import { publishQueue } from '../publishQueue';
import type { AgentVerbContext } from '../verbContext';
import { knownLaunchStartMs } from '../../../../shared/lib/knownLaunchStartMs';
import { isPushLive } from './isPushLive';

export type PushSettledPublishParams = Readonly<{
  ctx: AgentVerbContext;
  attemptId: AutoAttemptId;
}>;

export type PushSettledOutcome =
  'pushed' | 'failed' | 'fenced' | 'held' | 'interrupted' | 'live' | 'none';

const ABORT_CLAIM = 'publish_claim';
const ABORT_SETTLE = 'publish_settle';
const FENCED =
  'The Lead moved on or stopped before the push, so nothing was pushed. Retry the push';

type AttemptParams = {
  readonly attempt: AutoAttempt;
};

const pendingOf = ({ attempt }: AttemptParams): ResultPublish | null => {
  const snapshot = attempt.resultSnapshot;
  const envelope =
    typeof snapshot === 'object' && snapshot !== null && 'envelope' in snapshot
      ? snapshot.envelope
      : null;
  const record = publishOfResult({ result: envelope });
  return record?.state === 'pushing' ? record : null;
};

type WriteParams = {
  readonly ctx: AgentVerbContext;
  readonly attempt: AutoAttempt;
  readonly publish: ResultPublish;
  readonly isClaimed: boolean;
};

const writeSettled = async ({ ctx, attempt, publish, isClaimed }: WriteParams): Promise<void> => {
  await ctx.db.transaction({
    statements: [
      settleAutoAttemptPublishStatement({
        attemptId: attempt.id,
        generation: attempt.generation,
        publish,
        isClaimed,
        abortCode: ABORT_SETTLE,
      }),
      followAutoDelegationPublishStatement({
        delegationId: attempt.delegationId,
        generation: attempt.generation,
        publish,
      }),
    ],
  });
};

type RetryableParams = {
  readonly record: ResultPublish;
  readonly message: string;
  readonly nowMs: number;
};

const retryable = ({ record, message, nowMs }: RetryableParams): ResultPublish => ({
  ...record,
  startedAt: record.startedAt ?? nowMs,
  state: 'failed',
  message,
  isRetryable: true,
  isConfirmed: false,
});

type TaskParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly attemptId: AutoAttemptId;
  readonly sessionId: string;
  readonly mountId: string;
  readonly worktreePath: string;
};

const pushPending = async ({
  ctx,
  delegation,
  attemptId,
  sessionId,
  mountId,
  worktreePath,
}: TaskParams): Promise<PushSettledOutcome> => {
  const attempt = await getAutoAttempt({ db: ctx.db, attemptId });
  const record = attempt === null ? null : pendingOf({ attempt });
  if (attempt === null || record === null) {
    return 'none';
  }
  if (record.isConfirmed) {
    if (isPushLive({ record, nowMs: ctx.now(), launchStartMs: knownLaunchStartMs() })) {
      return 'live';
    }
    await writeSettled({
      ctx,
      attempt,
      publish: retryable({ record, message: INTERRUPTED_PUSH_MESSAGE, nowMs: ctx.now() }),
      isClaimed: true,
    });
    return 'interrupted';
  }
  const rule =
    record.branch === null
      ? null
      : holdingRuleOf({
          rules: await readHoldingRules({ db: ctx.db, delegation }),
          act: { kind: 'push', branch: record.branch, isForce: record.mode === 'force' },
        });
  if (rule !== null) {
    await writeSettled({
      ctx,
      attempt,
      publish: { ...record, state: 'awaiting_confirm', rule },
      isClaimed: false,
    });
    return 'held';
  }
  const claimed = await ctx.db.transaction({
    statements: [
      claimAutoAttemptPublishStatement({
        attemptId: attempt.id,
        treeId: attempt.treeId,
        generation: attempt.generation,
        ownerId: ctx.scheduler.ownerId,
        nowMs: ctx.now(),
        abortCode: ABORT_CLAIM,
      }),
    ],
  });
  if (claimed.status !== 'committed') {
    await writeSettled({
      ctx,
      attempt,
      publish: retryable({ record, message: FENCED, nowMs: ctx.now() }),
      isClaimed: false,
    });
    return 'fenced';
  }
  const executed = await executePublish({
    ctx,
    delegation,
    sessionId: brandId<SessionId>({ value: sessionId }),
    mountId,
    worktreePath,
    record: { ...record, isConfirmed: true },
  });
  await writeSettled({ ctx, attempt, publish: executed, isClaimed: true });
  return executed.state === 'pushed' ? 'pushed' : 'failed';
};

export const pushSettledPublish = async ({
  ctx,
  attemptId,
}: PushSettledPublishParams): Promise<PushSettledOutcome> => {
  const attempt = await getAutoAttempt({ db: ctx.db, attemptId });
  const delegation =
    attempt === null
      ? null
      : await getAutoDelegation({ db: ctx.db, delegationId: attempt.delegationId });
  const sessionId = delegation?.target['sessionId'];
  const mountId = delegation?.target['mountId'];
  const worktreePath = delegation?.target['worktreePath'];
  if (
    delegation === null ||
    typeof sessionId !== 'string' ||
    typeof mountId !== 'string' ||
    typeof worktreePath !== 'string'
  ) {
    return 'none';
  }
  return publishQueue.run({
    key: worktreePath,
    task: () => pushPending({ ctx, delegation, attemptId, sessionId, mountId, worktreePath }),
  });
};
