import {
  attachmentsResolvedBy,
  parseAutoDelegationRole,
  type ChildClosing,
} from '@goodboy/core/auto';
import {
  resolveAutoAttachmentStatements,
  type AutoAttempt,
  type AutoDelegation,
  type PlainStatement,
} from '@goodboy/db';
import type { AutoTreeId } from '@goodboy/types';
import { launchImagesOf } from '../launchSnapshot/launchImagesOf';

type Params = {
  readonly treeId: AutoTreeId;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
  readonly closing: ChildClosing;
  readonly isSuccess: boolean;
  readonly nowMs: number;
};

export const resolveAddressedAttachments = ({
  treeId,
  delegation,
  attempt,
  closing,
  isSuccess,
  nowMs,
}: Params): ReadonlyArray<PlainStatement> => {
  const role = parseAutoDelegationRole({ role: delegation.role });
  const given = launchImagesOf({ snapshot: attempt.launchSnapshot });
  if (role === null || given === null) {
    return [];
  }
  const resolved = attachmentsResolvedBy({ role, isSuccess, given, report: closing.attachments });
  return resolveAutoAttachmentStatements({
    treeId,
    attachmentIds: resolved.map((attachment) => attachment.id),
    resolvedBy: 'agent',
    delegationId: delegation.id,
    nowMs,
  });
};
