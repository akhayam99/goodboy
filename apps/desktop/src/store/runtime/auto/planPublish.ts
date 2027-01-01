import {
  CHECKS_RED_HOLD,
  isPublishAskedOf,
  publishGateOf,
  type ChangeRules,
  type DelegatePublish,
  type LeadPermissionValue,
  type RemoteRead,
  type ResultChecksRun,
  type ResultPublish,
} from '@goodboy/core/auto';
import { droppedCommitsOf, type DroppedCommits } from '@goodboy/core/auto/dropped-commits';
import { ownDiffFilesDifferOf } from '@goodboy/core/auto/own-diff';
import { pushKindOf, type PushKind } from '@goodboy/core/auto/push-kind';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { RangeCommit } from '../../../features/worktree/rangeCommit';
import { snapshotOf } from './attemptBaseline';
import { hostChangeRefusalOf } from './launchGuard/hostChangeRefusalOf';
import { holdingRuleOf } from './level/holdingRuleOf';
import type { HoldingRules } from './level/readHoldingRules';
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
  isForceRemembered: boolean;
  rules: HoldingRules;
  changes: ChangeRules;
}>;

const FOREIGN_COMMITS =
  'this push would drop commits of another author from origin, so nothing was pushed';

type HeldParams = {
  readonly wanted: DelegatePublish;
  readonly mode?: ResultPublish['mode'];
  readonly branch: string | null;
  readonly sha: string | null;
  readonly message: string;
  readonly isRetryable: boolean;
  readonly tries: number;
};

const held = ({
  wanted,
  mode = wanted.mode,
  branch,
  sha,
  message,
  isRetryable,
  tries,
}: HeldParams): ResultPublish => ({
  mode,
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
  unseenCommits: null,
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

type KindParams = {
  readonly ports: AutoPorts;
  readonly worktreePath: string;
  readonly remote: RemoteRead | null;
  readonly sha: string;
};

const pushKindFromOriginOf = async ({
  ports,
  worktreePath,
  remote,
  sha,
}: KindParams): Promise<PushKind> => {
  if (remote === null || remote.kind !== 'sha' || remote.sha === sha) {
    return pushKindOf({ remote, sha, isAncestor: null });
  }
  const isAncestor = await ports
    .isAncestor({ worktreePath, sha: remote.sha, head: sha })
    .catch((): null => null);
  return pushKindOf({ remote, sha, isAncestor });
};

type ForeignParams = {
  readonly ports: AutoPorts;
  readonly worktreePath: string;
  readonly startHead: string;
  readonly remoteSha: string;
  readonly sha: string;
};

type RangeParams = {
  readonly ports: AutoPorts;
  readonly worktreePath: string;
  readonly base: string;
  readonly head: string;
};

const rangeOrNullOf = async ({
  ports,
  worktreePath,
  base,
  head,
}: RangeParams): Promise<ReadonlyArray<RangeCommit> | null> =>
  ports.readCommitRange({ worktreePath, base, head }).catch((): null => null);

const droppedOf = async ({
  ports,
  worktreePath,
  startHead,
  remoteSha,
  sha,
}: ForeignParams): Promise<DroppedCommits> => {
  const [lost, added, unseen, tip] = await Promise.all([
    rangeOrNullOf({ ports, worktreePath, base: sha, head: remoteSha }),
    rangeOrNullOf({ ports, worktreePath, base: remoteSha, head: sha }),
    rangeOrNullOf({ ports, worktreePath, base: startHead, head: remoteSha }),
    rangeOrNullOf({ ports, worktreePath, base: `${sha}~1`, head: sha }),
  ]);
  const checkedAuthor = tip?.find((commit) => commit.sha === sha)?.author ?? null;
  return droppedCommitsOf({ checkedAuthor, lost, added, unseen });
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
  readonly isRewrite: boolean;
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
  isRewrite,
}: HostHoldParams): Promise<ResultPublish | null> => {
  const refusal = await hostChangeRefusalOf({
    ports,
    sessionId,
    worktreePath,
    branch,
    sha,
    changes,
    isRewrite,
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
  const remote = params.remote;
  if (remote !== null && remote.kind !== 'unknown' && remote.branch !== branch) {
    return held({
      wanted,
      branch,
      sha,
      message: `origin was read for ${remote.branch} at the start, but the push targets ${branch}, so nothing was pushed`,
      isRetryable: false,
      tries,
    });
  }
  const kind = await pushKindFromOriginOf({ ports, worktreePath, remote, sha });
  const mode = kind === 'lease' ? 'force' : 'push';
  const hostHold = await hostChangeHoldOf({
    ports,
    sessionId: params.sessionId,
    worktreePath,
    wanted,
    branch,
    sha,
    tries,
    changes: params.changes,
    isRewrite: kind === 'lease',
  });
  if (hostHold !== null) {
    return { ...hostHold, mode };
  }
  const rule = holdingRuleOf({
    rules: params.rules,
    act: { kind: 'push', branch, isForce: mode === 'force' },
  });
  const record: ResultPublish = {
    ...held({ wanted, mode, branch, sha, message: '', isRetryable: false, tries }),
    state: 'awaiting_confirm',
    message: null,
    ...(rule !== null && { rule }),
  };
  const isRemembered = mode === 'force' && params.isForceRemembered;
  const isAsked =
    rule !== null ||
    (!isRemembered &&
      isPublishAskedOf({
        mode,
        push: params.push,
        forcePush: params.forcePush,
        isOwnBranch: params.isOwnBranch,
      }));
  const state = isAsked ? record.state : 'pushing';
  if (kind !== 'lease' || remote === null || remote.kind !== 'sha') {
    return { ...record, state };
  }
  const startHead = snapshotOf({ baseline })?.head ?? null;
  if (startHead === null) {
    return held({
      wanted,
      mode,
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
      mode,
      branch,
      sha,
      message: 'the files could not be compared with the start, so nothing was pushed',
      isRetryable: true,
      tries,
    });
  }
  const dropped = await droppedOf({
    ports,
    worktreePath,
    startHead,
    remoteSha: remote.sha,
    sha,
  });
  if (dropped.kind === 'refuse') {
    return held({ wanted, mode, branch, sha, message: FOREIGN_COMMITS, isRetryable: false, tries });
  }
  try {
    const backupRef = await ports.createBackup({ worktreePath, branch, sha: remote.sha });
    if (startHead !== remote.sha) {
      await ports.createBackup({ worktreePath, branch, sha: startHead });
    }
    return {
      ...record,
      state: differing > 0 || dropped.kind === 'ask' ? 'awaiting_confirm' : state,
      leaseSha: remote.sha,
      backupRef,
      differingFiles: differing > 0 ? differing : null,
      unseenCommits: dropped.kind === 'ask' ? dropped.unseenCommits : null,
    };
  } catch (error) {
    return held({
      wanted,
      mode,
      branch,
      sha,
      message: `a backup of the branch on origin could not be kept (${formatError(error)}), so nothing was pushed. Fetch the branch and try again`,
      isRetryable: true,
      tries,
    });
  }
};
