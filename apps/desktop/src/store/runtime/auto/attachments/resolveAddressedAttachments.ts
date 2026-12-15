import {
  attachmentsResolvedBy,
  parseAutoDelegationRole,
  type ChildClosing,
} from '@goodboy/core/auto';
import {
  resolveAutoAttachments,
  type AutoAttempt,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { launchImagesOf } from '../launchSnapshot/launchImagesOf';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
  readonly closing: ChildClosing;
  readonly isSuccess: boolean;
};

export const resolveAddressedAttachments = async ({
  ctx,
  tree,
  delegation,
  attempt,
  closing,
  isSuccess,
}: Params): Promise<void> => {
  const role = parseAutoDelegationRole({ role: delegation.role });
  const given = launchImagesOf({ snapshot: attempt.launchSnapshot });
  if (role === null || given === null) {
    return;
  }
  const resolved = attachmentsResolvedBy({ role, isSuccess, given, report: closing.attachments });
  await resolveAutoAttachments({
    db: ctx.db,
    treeId: tree.id,
    attachmentIds: resolved.map((attachment) => attachment.id),
    resolvedBy: 'agent',
    delegationId: delegation.id,
    nowMs: ctx.now(),
  });
};
