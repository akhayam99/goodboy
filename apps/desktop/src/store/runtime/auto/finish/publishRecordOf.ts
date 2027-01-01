import {
  type ChecksVerdict,
  isAutoWriterRole,
  isFolderPlace,
  publishOfRequest,
  type ResultPublish,
} from '@goodboy/core/auto';
import { remoteOf } from '../attemptBaseline';
import { delegationRoleOf } from '../attemptEnvelope';
import { readChangeRules } from '../launchGuard/readChangeRules';
import { readHoldingRules } from '../level/readHoldingRules';
import { readIsForceRemembered } from '../level/readIsForceRemembered';
import { readIsOwnBranch } from '../level/readIsOwnBranch';
import { readPublishPermissions } from '../level/readPublishPermissions';
import { planPublish } from '../planPublish';
import type { ReviseParams } from './reviseParams';

type PublishRecordParams = {
  readonly params: ReviseParams;
  readonly outcome: string;
  readonly verification: ChecksVerdict | null;
};

export const publishRecordOf = async ({
  params,
  outcome,
  verification,
}: PublishRecordParams): Promise<ResultPublish | null> => {
  const { ctx, ended, delegation, attempt, closing, attribution } = params;
  const wanted = publishOfRequest({ request: delegation.request });
  const mountId = delegation.target['mountId'];
  const worktreePath = delegation.target['worktreePath'];
  const branch = delegation.target['branch'];
  const isPublisher =
    wanted !== null &&
    isAutoWriterRole({ role: delegationRoleOf({ delegation }) }) &&
    delegationRoleOf({ delegation }) !== 'scribe';
  if (!isPublisher || typeof mountId !== 'string' || typeof worktreePath !== 'string') {
    return null;
  }
  if (isFolderPlace({ mount: { id: mountId } })) {
    return null;
  }
  const { push, forcePush } = await readPublishPermissions({
    db: ctx.db,
    treeId: delegation.treeId,
  });
  const branchName = typeof branch === 'string' && branch !== '' ? branch : null;
  return planPublish({
    ports: ctx.ports,
    sessionId: params.tree.sessionId,
    worktreePath,
    branch: branchName,
    wanted,
    baseline: attempt.baseline,
    remote: remoteOf({ baseline: attempt.baseline }),
    outcome,
    exit: ended.exit,
    completion: closing.completion,
    checksRun: verification?.run ?? null,
    endHead: attribution.endHead,
    tries: 0,
    push,
    forcePush,
    isOwnBranch: await readIsOwnBranch({
      db: ctx.db,
      sessionId: params.tree.sessionId,
      mountId,
      branch: branchName,
    }),
    isForceRemembered: await readIsForceRemembered({
      db: ctx.db,
      sessionId: params.tree.sessionId,
      mountId,
      branch: branchName,
    }),
    rules: await readHoldingRules({ db: ctx.db, delegation }),
    changes: await readChangeRules({ db: ctx.db, treeId: delegation.treeId, attempt }),
  });
};
