import {
  CHECKS_RED_HOLD,
  isPublishAskedOf,
  ownDiffFilesDifferOf,
  publishGateOf,
  type ChangeRules,
  type DelegatePublish,
  type LeadPermissionValue,
  type RemoteRead,
  type ResultChecksRun,
  type ResultPublish,
} from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { snapshotOf } from './attemptBaseline';
import { hostChangeRefusalOf } from './launchGuard/hostChangeRefusalOf';
import type { AutoPorts } from './ports';

export type PlanPublishParams = Readonly<{
  ports: AutoPorts;
  sessionId: SessionId;
  worktreePath: string;
  branch: string | null;
  wanted: DelegatePublish;
  baseline: unknown;
  remote: RemoteRead | null;
  outcome: string;
  exit: string;
  completion: string;
  checksRun: ResultChecksRun | null;
  endHead: string | null;
  tries: number;
  push: LeadPermissionValue<'push'>;
  forcePush: LeadPermissionValue<'forcePush'>;
  isOwnBranch: boolean;
  changes: ChangeRules;
}>;

type HeldParams = {
  readonly wanted: DelegatePublish;
  readonly branch: string | null;
  readonly sha: string | null;
  readonly message: string;
  readonly isRetryable: boolean;
  readonly tries: number;
};

const held = ({ wanted, branch, sha, message, isRetryable, tries }: HeldParams): ResultPublish => ({
  mode: wanted.mode,
  state: 'failed',
  branch,
  sha,
  leaseSha: null,
  backupRef: null,
  message,
  isRetryable,
  isConfirmed: false,
  startedAt: null,
  tries,
  reviewerReportId: wanted.reviewerReportId,
  differingFiles: null,
});

type OwnDiffParams = {
  readonly ports: AutoPorts;
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly startHead: string;
  readonly sha: string;
};

const differingFilesOf = async ({
  ports,
  sessionId,
  worktreePath,
  startHead,
  sha,
}: OwnDiffParams): Promise<number | null> => {
  if (startHead === sha) {
    return 0;
  }
  try {
    const [before, after] = await Promise.all([
      ports.readOwnPatch({ sessionId, worktreePath, head: startHead }),
      ports.readOwnPatch({ sessionId, worktreePath, head: sha }),
    ]);
    return ownDiffFilesDifferOf({ before, after });
  } catch {
    return null;
  }
};

type HostHoldParams = {
  readonly ports: AutoPorts;
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly wanted: DelegatePublish;
  readonly branch: string;
  readonly sha: string;
  readonly tries: number;
  readonly changes: ChangeRules;
};

const hostChangeHoldOf = async ({
  ports,
  sessionId,
  worktreePath,
  wanted,
  branch,
  sha,
  tries,
  changes,
}: HostHoldParams): Promise<ResultPublish | null> => {
  const refusal = await hostChangeRefusalOf({
    ports,
    sessionId,
    worktreePath,
    branch,
    sha,
    changes,
  });
  if (refusal === null) {
    return null;
  }
  return held({
    wanted,
    branch,
    sha,
    message: refusal.message,
    isRetryable: refusal.isRetryable,
    tries,
  });
};

export const planPublish = async (params: PlanPublishParams): Promise<ResultPublish> => {
  const { ports, worktreePath, branch, wanted, baseline, checksRun, tries } = params;
  const gate = publishGateOf({
    outcome: params.outcome,
    exit: params.exit,
    completion: params.completion,
    checksVerdict: checksRun?.verdict ?? null,
  });
  const sha = checksRun?.commit ?? params.endHead;
  if (gate.kind === 'held') {
    return held({
      wanted,
      branch,
      sha,
      message: gate.message,
      isRetryable: gate.message === CHECKS_RED_HOLD,
      tries,
    });
  }
  if (branch === null || sha === null) {
    return held({
      wanted,
      branch,
      sha,
      message: 'the branch or the checked commit is unknown',
      isRetryable: false,
      tries,
    });
  }
  const hostHold = await hostChangeHoldOf({
    ports,
    sessionId: params.sessionId,
    worktreePath,
    wanted,
    branch,
    sha,
    tries,
    changes: params.changes,
  });
  if (hostHold !== null) {
    return hostHold;
  }
  const remote = params.remote;
  const mode = remote?.kind === 'absent' ? 'push' : wanted.mode;
  const record: ResultPublish = {
    ...held({ wanted, branch, sha, message: '', isRetryable: false, tries }),
    mode,
    state: 'awaiting_confirm',
    message: null,
  };
  const isAsked = isPublishAskedOf({
    mode,
    push: params.push,
    forcePush: params.forcePush,
    isOwnBranch: params.isOwnBranch,
  });
  const state = isAsked ? record.state : 'pushing';
  if (mode === 'push') {
    return { ...record, state };
  }
  if (remote === null || remote.kind !== 'sha') {
    return held({
      wanted,
      branch,
      sha,
      message: 'origin was not read when the agent started, so a force push is not safe',
      isRetryable: false,
      tries,
    });
  }
  const startHead = snapshotOf({ baseline })?.head ?? null;
  if (startHead === null) {
    return held({
      wanted,
      branch,
      sha,
      message: 'the start of the work was not recorded, so no backup can be kept',
      isRetryable: false,
      tries,
    });
  }
  const differing = await differingFilesOf({
    ports,
    sessionId: params.sessionId,
    worktreePath,
    startHead,
    sha,
  });
  if (differing === null) {
    return held({
      wanted,
      branch,
      sha,
      message: 'the files could not be compared with the start, so nothing was pushed',
      isRetryable: true,
      tries,
    });
  }
  try {
    const backupRef = await ports.createBackup({ worktreePath, branch, sha: remote.sha });
    if (startHead !== remote.sha) {
      await ports.createBackup({ worktreePath, branch, sha: startHead });
    }
    return {
      ...record,
      state: differing > 0 ? 'awaiting_confirm' : state,
      leaseSha: remote.sha,
      backupRef,
      differingFiles: differing > 0 ? differing : null,
    };
  } catch (error) {
    return held({
      wanted,
      branch,
      sha,
      message: `a backup of the branch on origin could not be kept (${formatError(error)}), so nothing was pushed. Fetch the branch and try again`,
      isRetryable: true,
      tries,
    });
  }
};
