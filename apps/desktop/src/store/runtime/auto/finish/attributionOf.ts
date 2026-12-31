import {
  attributeChanges,
  changedLinesOfPatch,
  isAutoWriterRole,
  remoteVerdictOf,
  type ResultRemote,
} from '@goodboy/core/auto';
import type { AutoAttempt, AutoDelegation } from '@goodboy/db';
import { brandId, type SessionId } from '@goodboy/types';
import { delegationMountIdOf } from '../../../../features/auto/delegationMountIdOf';
import { remoteOf, snapshotOf } from '../attemptBaseline';
import { placeOfDelegation } from '../asks/mergeHold/placeOfDelegation';
import { withMergeHeld } from '../asks/mergeHold/withMergeHeld';
import { delegationRoleOf } from '../attemptEnvelope';
import { landingRefusalOf } from '../launchGuard/landingRefusalOf';
import { readCommittedPatchOf } from '../launchGuard/readCommittedPatchOf';
import { isPlaceMount } from '../mount/isPlaceMount';
import type { ChildTurnEnded } from '../ports';
import { readCommittedFilesOf } from '../readCommittedFiles';
import { readSnapshot } from '../readSnapshot';
import type { AgentVerbContext } from '../verbContext';
import { folderAttributionOf } from './folderAttributionOf';
import type { Attribution } from './reviseParams';
import { scopeOutcomeOf } from './scopeOutcomeOf';

type AttributionParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
  readonly ended: ChildTurnEnded;
};

type RemoteWatchParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
  readonly worktreePath: string;
};

const remoteOfAttempt = async ({
  ctx,
  delegation,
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
  const sessionId = delegation.target['sessionId'];
  const mountId = delegation.target['mountId'];
  const isMoved = after.kind === 'sha' && (before.kind !== 'sha' || before.sha !== after.sha);
  if (isMoved && typeof sessionId === 'string' && typeof mountId === 'string') {
    await withMergeHeld({
      ctx,
      place: {
        ...placeOfDelegation({
          delegation,
          sessionId: brandId<SessionId>({ value: sessionId }),
          mountId,
        }),
        branch: after.branch,
      },
      sha: after.sha,
      push: async () => undefined,
      isOnline: () => true,
      refused: () => undefined,
    });
  }
  return remoteVerdictOf({ before, after });
};

export const attributionOf = async ({
  ctx,
  delegation,
  attempt,
  ended,
}: AttributionParams): Promise<Attribution> => {
  const mountId = delegationMountIdOf({ delegation });
  if (mountId !== null && isPlaceMount({ mount: { id: mountId } })) {
    return folderAttributionOf({ ctx, delegation, attempt, ended, placeId: mountId });
  }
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
  const remote = await remoteOfAttempt({ ctx, delegation, attempt, worktreePath });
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
    isBaselineKnown: baseline !== null,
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
