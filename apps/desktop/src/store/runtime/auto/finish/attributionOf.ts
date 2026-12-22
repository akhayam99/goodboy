import {
  attributeChanges,
  changedLinesOfPatch,
  isAutoWriterRole,
  remoteVerdictOf,
  type ResultRemote,
} from '@goodboy/core/auto';
import type { AutoAttempt, AutoDelegation } from '@goodboy/db';
import { remoteOf, snapshotOf } from '../attemptBaseline';
import { delegationRoleOf } from '../attemptEnvelope';
import { landingRefusalOf } from '../launchGuard/landingRefusalOf';
import { readCommittedPatchOf } from '../launchGuard/readCommittedPatchOf';
import { readCommittedFilesOf } from '../readCommittedFiles';
import { readSnapshot } from '../readSnapshot';
import type { AgentVerbContext } from '../verbContext';
import type { Attribution } from './reviseParams';
import { scopeOutcomeOf } from './scopeOutcomeOf';

type AttributionParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
};

type RemoteWatchParams = {
  readonly ctx: AgentVerbContext;
  readonly attempt: AutoAttempt;
  readonly worktreePath: string;
};

const remoteOfAttempt = async ({
  ctx,
  attempt,
  worktreePath,
}: RemoteWatchParams): Promise<ResultRemote | null> => {
  const before = remoteOf({ baseline: attempt.baseline });
  if (before === null) {
    return null;
  }
  const after = await ctx.ports.readRemoteHead({
    worktreePath,
    branch: before.kind === 'unknown' ? null : before.branch,
  });
  return remoteVerdictOf({ before, after });
};

export const attributionOf = async ({
  ctx,
  delegation,
  attempt,
}: AttributionParams): Promise<Attribution> => {
  const worktreePath = delegation.target['worktreePath'];
  if (typeof worktreePath !== 'string') {
    return {
      changedFiles: [],
      changedLines: null,
      setAside: null,
      remote: null,
      endHead: null,
      refusal: null,
    };
  }
  const result = await readSnapshot({ ports: ctx.ports, worktreePath });
  const remote = await remoteOfAttempt({ ctx, attempt, worktreePath });
  const baseline = snapshotOf({ baseline: attempt.baseline });
  const isWriter = isAutoWriterRole({ role: delegationRoleOf({ delegation }) });
  const committedPaths = isWriter
    ? await readCommittedFilesOf({ ports: ctx.ports, worktreePath, baseline, result })
    : null;
  const readPatch = () =>
    readCommittedPatchOf({ ports: ctx.ports, worktreePath, baseline, result });
  const patch = isWriter ? await readPatch() : null;
  const attributed = attributeChanges({ baseline, result, isWriter, committedPaths, patch });
  const setAside = scopeOutcomeOf({
    role: delegationRoleOf({ delegation }),
    baseline,
    changedPaths: attributed.isComplete ? attributed.changedPaths : null,
  });
  const refusal = await landingRefusalOf({
    db: ctx.db,
    delegation,
    attempt,
    changedPaths: attributed.isComplete ? attributed.changedPaths : null,
    readPatch: isWriter ? async () => patch : readPatch,
  });
  return {
    changedFiles: attributed.changedFiles,
    changedLines: patch === null ? null : changedLinesOfPatch({ patch }),
    setAside,
    remote,
    endHead: result?.head ?? null,
    refusal,
  };
};
