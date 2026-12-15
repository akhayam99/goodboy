import { reopenAutoAttachment, resolveAutoAttachments } from '@goodboy/db';
import type { AutoTreeId, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';
import { useAppStore } from '../../store';

type Params = Readonly<{
  sessionId: SessionId;
  treeId: AutoTreeId;
  attachmentId: string;
  isResolved: boolean;
}>;

export const setAttachmentResolved = async ({
  sessionId,
  treeId,
  attachmentId,
  isResolved,
}: Params): Promise<void> => {
  if (isResolved) {
    await resolveAutoAttachments({
      db: tauriDatabase,
      treeId,
      attachmentIds: [attachmentId],
      resolvedBy: 'user',
      delegationId: null,
      nowMs: Date.now(),
    });
    await useAppStore.getState().loadAutoTrees({ sessionId });
    return;
  }
  await reopenAutoAttachment({ db: tauriDatabase, treeId, attachmentId });
  await useAppStore.getState().loadAutoTrees({ sessionId });
};
