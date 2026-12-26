import type { ResultPublish } from '@goodboy/core/auto';
import { HOOK_FAILED_TITLE, isPrePushHookFailureOf } from '@goodboy/core/auto/publish';
import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { placeOfDelegation } from './asks/mergeHold/placeOfDelegation';
import { withMergeHeld } from './asks/mergeHold/withMergeHeld';
import type { AutoPorts, PushBranchOutcome } from './ports';
import { onlineShaOf } from './settledPush/onlineShaOf';
import type { AgentVerbContext } from './verbContext';

export type ExecutePublishParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
  worktreePath: string;
  record: ResultPublish;
  ctx: AgentVerbContext;
  delegation: AutoDelegation;
}>;

type FailedParams = {
  readonly record: ResultPublish;
  readonly message: string;
  readonly isRetryable: boolean;
};

const failed = ({ record, message, isRetryable }: FailedParams): ResultPublish => ({
  ...record,
  state: 'failed',
  message,
  isRetryable,
  isConfirmed: true,
  tries: record.tries + 1,
});

type PushedParams = {
  readonly record: ResultPublish;
};

const pushed = ({ record }: PushedParams): ResultPublish => ({
  ...record,
  state: 'pushed',
  message: null,
  isRetryable: false,
  isConfirmed: true,
  tries: record.tries + 1,
});

type PushParams = Omit<ExecutePublishParams, 'ctx' | 'delegation'> & {
  readonly ports: AutoPorts;
  readonly branch: string;
  readonly sha: string;
};

const pushOf = async ({
  ports,
  sessionId,
  mountId,
  worktreePath,
  record,
  branch,
  sha,
}: PushParams): Promise<PushBranchOutcome> => {
  try {
    return await ports.pushBranch({
      sessionId,
      mountId,
      worktreePath,
      branch,
      sha,
      leaseSha: record.leaseSha,
      isForce: record.mode === 'force',
    });
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
};

const pushChecked = async ({
  ports,
  worktreePath,
  record,
  branch,
  sha,
  ...rest
}: PushParams): Promise<ResultPublish> => {
  if ((await onlineShaOf({ ports, worktreePath, branch })) === sha) {
    return pushed({ record });
  }
  const outcome = await pushOf({ ...rest, ports, worktreePath, record, branch, sha });
  if (outcome.kind === 'pushed') {
    return pushed({ record });
  }
  if (outcome.kind === 'stale') {
    return failed({ record, message: outcome.message, isRetryable: true });
  }
  if ((await onlineShaOf({ ports, worktreePath, branch })) === sha) {
    return pushed({ record });
  }
  if (isPrePushHookFailureOf({ output: outcome.message })) {
    return failed({
      record,
      message: `${HOOK_FAILED_TITLE}\n${outcome.message}`,
      isRetryable: false,
    });
  }
  return failed({ record, message: outcome.message, isRetryable: true });
};

export const executePublish = async ({
  ctx,
  delegation,
  sessionId,
  mountId,
  worktreePath,
  record,
}: ExecutePublishParams): Promise<ResultPublish> => {
  const { ports } = ctx;
  const { branch, sha } = record;
  if (branch === null || sha === null) {
    return failed({
      record,
      message: 'the branch or the checked commit is unknown',
      isRetryable: false,
    });
  }
  return withMergeHeld({
    ctx,
    place: { ...placeOfDelegation({ delegation, sessionId, mountId }), worktreePath, branch },
    sha,
    push: () => pushChecked({ ports, sessionId, mountId, worktreePath, record, branch, sha }),
    isOnline: ({ outcome }) => outcome.state === 'pushed',
    refused: async ({ reason }) => {
      const isOnline = (await onlineShaOf({ ports, worktreePath, branch })) === sha;
      const lead = isOnline ? 'This commit is already online.' : 'Nothing was pushed.';
      return failed({ record, message: `${lead} ${reason}`, isRetryable: true });
    },
  });
};
