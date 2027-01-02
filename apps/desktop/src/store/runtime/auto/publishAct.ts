import {
  canPutBackPublish,
  canRetryPublish,
  checksRunOfResult,
  publishOfRequest,
  publishOfResult,
  type RemoteRead,
  type ResultPublish,
} from '@goodboy/core/auto';
import {
  getAutoDelegation,
  listAutoAttemptsOfDelegation,
  patchAutoAttemptPublishStatement,
  patchAutoDelegationPublishStatement,
  type AutoDelegation,
} from '@goodboy/db';
import { isPushInterrupted } from '@goodboy/core/auto/publish';
import { brandId, type AutoDelegationId, type SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { knownLaunchStartMs } from '../../../shared/lib/knownLaunchStartMs';
import type {
  PublishAct,
  PublishResult,
  PublishRowResult,
} from '../../../features/auto/publishPort';
import { releaseHeldPullRequests } from './asks/releaseHeldPullRequests';
import { delegationRoleOf } from './attemptEnvelope';
import { placeOfDelegation } from './asks/mergeHold/placeOfDelegation';
import { withMergeHeld } from './asks/mergeHold/withMergeHeld';
import { onlineShaOf } from './settledPush/onlineShaOf';
import { executePublish } from './executePublish';
import { readChangeRules } from './launchGuard/readChangeRules';
import { readHoldingRules } from './level/readHoldingRules';
import { readIsForceRemembered } from './level/readIsForceRemembered';
import { readIsOwnBranch } from './level/readIsOwnBranch';
import { writeForceRemembered } from './level/writeForceRemembered';
import { readPublishPermissions } from './level/readPublishPermissions';
import { planPublish } from './planPublish';
import type { PushBranchOutcome, RestoreBackupOutcome } from './ports';
import { publishQueue } from './publishQueue';
import { readSnapshot } from './readSnapshot';
import type { AgentVerbContext } from './verbContext';
import { isRecord } from '@goodboy/types/helpers';

export type PublishActParams = Readonly<{
  ctx: AgentVerbContext;
  act: PublishAct;
  delegationIds: ReadonlyArray<AutoDelegationId>;
  isRemembered?: boolean;
}>;

const ABORT_FENCE_DELEGATION = 'fence_delegation';
const ABORT_FENCE_ATTEMPT = 'fence_attempt';

const GONE = 'This result is no longer here, so there is nothing to push.';
const NOTHING_TO_ACT_ON = 'This agent has no push to act on.';
const ALREADY_PUSHING = 'This push is already under way.';
const NOT_WAITING = 'This push is not waiting for an answer.';
const CANNOT_RETRY = 'This push cannot be tried again.';
const CANNOT_PUT_BACK = "This force push can't be undone.";
const BRANCH_MOVED_SINCE_PUSH = 'it moved after the push.';
const NOT_READABLE = 'it could not be read.';
const NOTHING_CHANGED = "Couldn't undo the force push. Nothing changed on origin or here:";
const LOCAL_LEFT = 'The local branch was left as it is:';
const NOT_SAVED = 'The push was not saved on the card because the result moved on.';
const STORAGE_FAILED = 'The push ran but the card could not save its result. Saving it is retried';
const SETTLE_RETRY_MS: ReadonlyArray<number> = [2_000, 10_000, 30_000, 120_000, 600_000];
const NOT_KEPT = 'This branch always asks, so nothing was kept';
const UNKNOWN_RESULT =
  'The push ran but its result was not saved. Retry the push to check the branch online';

type RefusedParams = {
  readonly delegationId: AutoDelegationId;
  readonly message: string;
};

const refused = ({ delegationId, message }: RefusedParams): PublishRowResult => ({
  delegationId,
  state: 'refused',
  message,
});

type WriteParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly record: ResultPublish;
  readonly expectedState?: ResultPublish['state'];
};

const writeRecord = async ({
  ctx,
  delegation,
  record,
  expectedState,
}: WriteParams): Promise<PublishRowResult> => {
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const latest = attempts.filter((attempt) => attempt.state === 'ended').at(-1);
  const written = await ctx.db.transaction({
    statements: [
      patchAutoDelegationPublishStatement({
        delegationId: delegation.id,
        generation: delegation.generation,
        publish: record,
        ...(expectedState !== undefined && { expectedState }),
        abortCode: ABORT_FENCE_DELEGATION,
      }),
      ...(latest === undefined
        ? []
        : [
            patchAutoAttemptPublishStatement({
              attemptId: latest.id,
              generation: latest.generation,
              publish: record,
              ...(expectedState !== undefined && { expectedState }),
              abortCode: ABORT_FENCE_ATTEMPT,
            }),
          ]),
    ],
  });
  if (written.status !== 'committed') {
    return refused({ delegationId: delegation.id, message: NOT_SAVED });
  }
  return { delegationId: delegation.id, state: record.state, message: record.message };
};

type RowParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly worktreePath: string;
  readonly record: ResultPublish;
  readonly isRemembered?: boolean;
};

type PushRowParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly worktreePath: string;
  readonly toPush: ResultPublish;
  readonly fromState: ResultPublish['state'];
};

type SaveAgainParams = {
  readonly ctx: AgentVerbContext;
  readonly delegationId: AutoDelegationId;
  readonly record: ResultPublish;
  readonly expectedState?: ResultPublish['state'];
};

const saveAgain = ({
  ctx,
  delegationId,
  record,
  expectedState,
}: SaveAgainParams): Promise<PublishRowResult> =>
  getAutoDelegation({ db: ctx.db, delegationId })
    .then((fresh): Promise<PublishRowResult> =>
      fresh === null
        ? Promise.resolve(refused({ delegationId, message: GONE }))
        : writeRecord({ ctx, delegation: fresh, record, expectedState }),
    )
    .catch((): PublishRowResult => ({
      ...refused({ delegationId, message: STORAGE_FAILED }),
      isStorageFailure: true,
    }));

type SettleLaterParams = {
  readonly ctx: AgentVerbContext;
  readonly delegationId: AutoDelegationId;
  readonly executed: ResultPublish;
};

type WaitParams = {
  readonly ms: number;
};

const waitFor = ({ ms }: WaitParams): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const settleLater = async ({ ctx, delegationId, executed }: SettleLaterParams): Promise<void> => {
  for (let attempt = 0; ; attempt += 1) {
    await waitFor({ ms: SETTLE_RETRY_MS[Math.min(attempt, SETTLE_RETRY_MS.length - 1)] ?? 0 });
    const saved = await saveAgain({
      ctx,
      delegationId,
      record: executed,
      expectedState: 'pushing',
    });
    if (saved.isStorageFailure !== true) {
      return;
    }
  }
};

type SettleParams = {
  readonly ctx: AgentVerbContext;
  readonly delegationId: AutoDelegationId;
  readonly executed: ResultPublish;
  readonly pending: ResultPublish;
};

const settleRow = async ({
  ctx,
  delegationId,
  executed,
  pending,
}: SettleParams): Promise<PublishRowResult> => {
  for (let write = 0; write < 2; write += 1) {
    const saved = await saveAgain({ ctx, delegationId, record: executed });
    if (saved.state !== 'refused') {
      return saved;
    }
  }
  const last = await saveAgain({
    ctx,
    delegationId,
    record: {
      ...executed,
      state: 'failed',
      message: UNKNOWN_RESULT,
      isRetryable: true,
      isConfirmed: false,
      tries: pending.tries,
    },
  });
  if (last.isStorageFailure === true) {
    void settleLater({ ctx, delegationId, executed });
  }
  return last;
};

const pushRow = async ({
  ctx,
  delegation,
  sessionId,
  mountId,
  worktreePath,
  toPush,
  fromState,
}: PushRowParams): Promise<PublishRowResult> => {
  const pending: ResultPublish = {
    ...toPush,
    state: 'pushing',
    message: null,
    isRetryable: false,
    isConfirmed: true,
    startedAt: ctx.now(),
  };
  const saved = await writeRecord({ ctx, delegation, record: pending, expectedState: fromState });
  if (saved.state === 'refused') {
    return saved;
  }
  const executed = await executePublish({
    ctx,
    delegation,
    sessionId,
    mountId,
    worktreePath,
    record: pending,
  });
  return settleRow({ ctx, delegationId: delegation.id, executed, pending });
};

type RememberParams = {
  readonly ctx: AgentVerbContext;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly branch: string | null;
};

const rememberOf = async ({
  ctx,
  sessionId,
  mountId,
  branch,
}: RememberParams): Promise<string | null> => {
  const [settled] = await Promise.allSettled([
    writeForceRemembered({ db: ctx.db, sessionId, mountId, branch, now: ctx.now() }),
  ]);
  if (settled?.status === 'rejected') {
    return formatError(settled.reason);
  }
  return settled?.status === 'fulfilled' && settled.value ? null : NOT_KEPT;
};

const confirmRow = async ({
  ctx,
  delegation,
  sessionId,
  mountId,
  worktreePath,
  record,
  isRemembered = false,
}: RowParams): Promise<PublishRowResult> => {
  const isPushNow = record.state === 'declined' && record.mode === 'push';
  if (record.state !== 'awaiting_confirm' && !isPushNow) {
    return refused({ delegationId: delegation.id, message: NOT_WAITING });
  }
  const rememberFailure =
    isRemembered && record.mode === 'force'
      ? await rememberOf({ ctx, sessionId, mountId, branch: record.branch })
      : null;
  const pushed = await pushRow({
    ctx,
    delegation,
    sessionId,
    mountId,
    worktreePath,
    toPush: record,
    fromState: record.state,
  });
  return rememberFailure === null ? pushed : { ...pushed, rememberFailure };
};

const declineRow = async ({ ctx, delegation, record }: RowParams): Promise<PublishRowResult> => {
  if (record.state !== 'awaiting_confirm') {
    return refused({ delegationId: delegation.id, message: NOT_WAITING });
  }
  return writeRecord({
    ctx,
    delegation,
    record: { ...record, state: 'declined', message: null, isRetryable: false },
  });
};

type EndingParams = {
  readonly result: unknown;
};

type Ending = Readonly<{ exit: string; completion: string }>;

const endingOf = ({ result }: EndingParams): Ending => {
  const process = isRecord(result) && isRecord(result['process']) ? result['process'] : {};
  const declared = isRecord(result) && isRecord(result['declared']) ? result['declared'] : {};
  const exit = process['exit'];
  const completion = declared['completion'];
  return {
    exit: typeof exit === 'string' ? exit : 'error',
    completion: typeof completion === 'string' ? completion : 'none',
  };
};

type RemoteNowParams = {
  readonly ports: AgentVerbContext['ports'];
  readonly worktreePath: string;
  readonly branch: string | null;
};

const remoteNowOf = async ({
  ports,
  worktreePath,
  branch,
}: RemoteNowParams): Promise<RemoteRead | null> => {
  if (branch === null) {
    return null;
  }
  try {
    return await ports.readRemoteHead({ worktreePath, branch });
  } catch {
    return { kind: 'unknown' };
  }
};

const retryRow = async (params: RowParams): Promise<PublishRowResult> => {
  const { ctx, delegation, worktreePath, record } = params;
  const wanted = publishOfRequest({ request: delegation.request });
  if (!canRetryPublish({ publish: record })) {
    return refused({ delegationId: delegation.id, message: CANNOT_RETRY });
  }
  if (record.isConfirmed && record.mode === 'push') {
    return pushRow({ ...params, toPush: record, fromState: record.state });
  }
  if (wanted === null) {
    return refused({ delegationId: delegation.id, message: CANNOT_RETRY });
  }
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const ended = attempts.filter((attempt) => attempt.state === 'ended').at(-1) ?? null;
  const baseline = ended?.baseline;
  const ending = endingOf({ result: delegation.result });
  const remote = await remoteNowOf({ ports: ctx.ports, worktreePath, branch: record.branch });
  const { push, forcePush } = await readPublishPermissions({
    db: ctx.db,
    treeId: delegation.treeId,
  });
  const isOwnBranch = await readIsOwnBranch({
    db: ctx.db,
    sessionId: params.sessionId,
    mountId: params.mountId,
    branch: record.branch,
  });
  const isForceRemembered = await readIsForceRemembered({
    db: ctx.db,
    sessionId: params.sessionId,
    mountId: params.mountId,
    branch: record.branch,
  });
  const planned = await planPublish({
    ports: ctx.ports,
    sessionId: params.sessionId,
    worktreePath,
    branch: record.branch,
    wanted,
    baseline,
    remote,
    outcome: delegation.outcome ?? 'failed',
    exit: ending.exit,
    completion: ending.completion,
    checksRun: checksRunOfResult({ result: delegation.result }),
    endHead: record.sha,
    tries: record.tries + 1,
    push,
    forcePush,
    isOwnBranch,
    isForceRemembered,
    rules: await readHoldingRules({ db: ctx.db, delegation }),
    changes: await readChangeRules({ db: ctx.db, treeId: delegation.treeId, attempt: ended }),
  });
  if (planned.state !== 'pushing') {
    return writeRecord({ ctx, delegation, record: planned });
  }
  return pushRow({ ...params, toPush: planned, fromState: record.state });
};

type RestoreLocalParams = {
  readonly ctx: AgentVerbContext;
  readonly worktreePath: string;
  readonly branch: string;
  readonly sha: string;
  readonly backupRef: string;
};

const restoreLocal = async ({
  ctx,
  worktreePath,
  branch,
  sha,
  backupRef,
}: RestoreLocalParams): Promise<RestoreBackupOutcome> => {
  const head = await readSnapshot({ ports: ctx.ports, worktreePath });
  if (head === null) {
    return { kind: 'blocked', message: NOT_READABLE };
  }
  if (head.head !== sha) {
    return { kind: 'blocked', message: BRANCH_MOVED_SINCE_PUSH };
  }
  return ctx.ports
    .restoreBackup({ worktreePath, branch, expectedHead: sha, backupRef })
    .catch((error: unknown): RestoreBackupOutcome => ({
      kind: 'blocked',
      message: formatError(error),
    }));
};

const putBackNow = async ({
  ctx,
  delegation,
  sessionId,
  mountId,
  worktreePath,
  record,
}: RowParams): Promise<PublishRowResult> => {
  const { branch, sha, backupRef, leaseSha } = record;
  if (
    !canPutBackPublish({ publish: record }) ||
    branch === null ||
    sha === null ||
    backupRef === null ||
    leaseSha === null
  ) {
    return refused({ delegationId: delegation.id, message: CANNOT_PUT_BACK });
  }
  const pushed = await ctx.ports
    .pushBranch({
      sessionId,
      mountId,
      worktreePath,
      branch,
      sha: leaseSha,
      leaseSha: sha,
      isForce: true,
    })
    .catch((error: unknown): PushBranchOutcome => ({
      kind: 'failed',
      message: formatError(error),
    }));
  if (
    pushed.kind !== 'pushed' &&
    (pushed.kind === 'stale' ||
      (await onlineShaOf({ ports: ctx.ports, worktreePath, branch })) !== leaseSha)
  ) {
    return refused({
      delegationId: delegation.id,
      message: `${NOTHING_CHANGED} ${pushed.message}`,
    });
  }
  const local = await restoreLocal({ ctx, worktreePath, branch, sha, backupRef });
  return writeRecord({
    ctx,
    delegation,
    record: {
      ...record,
      state: 'put_back',
      message: local.kind === 'restored' ? null : `${LOCAL_LEFT} ${local.message}`,
      isRetryable: false,
    },
  });
};

const putBackRow = async ({
  ctx,
  delegation,
  sessionId,
  mountId,
  worktreePath,
  record,
}: RowParams): Promise<PublishRowResult> => {
  const { branch, leaseSha } = record;
  if (leaseSha === null) {
    return refused({ delegationId: delegation.id, message: CANNOT_PUT_BACK });
  }
  return withMergeHeld({
    ctx,
    place: { ...placeOfDelegation({ delegation, sessionId, mountId }), worktreePath, branch },
    sha: leaseSha,
    push: () => putBackNow({ ctx, delegation, sessionId, mountId, worktreePath, record }),
    isOnline: ({ outcome }) => outcome.state === 'put_back',
    refused: ({ reason }) =>
      refused({ delegationId: delegation.id, message: `${NOTHING_CHANGED} ${reason}` }),
  });
};

const ROW_ACTS: Readonly<Record<PublishAct, (params: RowParams) => Promise<PublishRowResult>>> = {
  confirm: confirmRow,
  decline: declineRow,
  retry: retryRow,
  put_back: putBackRow,
};

type OneParams = {
  readonly ctx: AgentVerbContext;
  readonly act: PublishAct;
  readonly delegationId: AutoDelegationId;
  readonly isRemembered: boolean;
};

const actOnOne = async ({
  ctx,
  act,
  delegationId,
  isRemembered,
}: OneParams): Promise<PublishRowResult> => {
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId });
  if (delegation === null || delegation.state !== 'settled') {
    return refused({ delegationId, message: GONE });
  }
  const record = publishOfResult({ result: delegation.result });
  const mountId = delegation.target['mountId'];
  const worktreePath = delegation.target['worktreePath'];
  const sessionId = delegation.target['sessionId'];
  if (
    record === null ||
    typeof mountId !== 'string' ||
    typeof worktreePath !== 'string' ||
    typeof sessionId !== 'string' ||
    (delegationRoleOf({ delegation }) === 'scribe' && record.mode !== 'push')
  ) {
    return refused({ delegationId, message: NOTHING_TO_ACT_ON });
  }
  return publishQueue.run({
    key: worktreePath,
    task: async () => {
      const fresh = await getAutoDelegation({ db: ctx.db, delegationId });
      const current = fresh === null ? null : publishOfResult({ result: fresh.result });
      if (fresh === null || current === null) {
        return refused({ delegationId, message: GONE });
      }
      if (isPushInterrupted({ publish: current, launchStartMs: knownLaunchStartMs() })) {
        return act === 'retry'
          ? pushRow({
              ctx,
              delegation: fresh,
              sessionId: brandId<SessionId>({ value: sessionId }),
              mountId,
              worktreePath,
              toPush: current,
              fromState: 'pushing',
            })
          : refused({ delegationId, message: CANNOT_RETRY });
      }
      if (current.state === 'pushing' && current.isConfirmed) {
        return refused({ delegationId, message: ALREADY_PUSHING });
      }
      return ROW_ACTS[act]({
        ctx,
        delegation: fresh,
        sessionId: brandId<SessionId>({ value: sessionId }),
        mountId,
        worktreePath,
        record: current,
        isRemembered,
      });
    },
  });
};

export const publishAct = async ({
  ctx,
  act,
  delegationIds,
  isRemembered = false,
}: PublishActParams): Promise<PublishResult> => {
  const rows: PublishRowResult[] = [];
  for (const delegationId of delegationIds) {
    rows.push(await actOnOne({ ctx, act, delegationId, isRemembered }));
  }
  await releaseHeldPullRequests({ ctx, rows });
  return { kind: 'done', rows };
};
