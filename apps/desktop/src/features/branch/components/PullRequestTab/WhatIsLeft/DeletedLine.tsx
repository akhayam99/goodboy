import { useState } from 'react';
import { Button, ICON_SIZE, Notice, formatError } from '@goodboy/ui';
import { Check, TriangleAlert } from '@goodboy/ui/icons';
import type { DeletedBranch, MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { formatBytes } from '../../../../../shared/utils/formatBytes';
import { handDeletedMounts } from '../../../../actions/kinds/handDeletedMounts';
import { restoreFolderAndBranch } from '../../../../actions/kinds/restoreFolderAndBranch';
import { computerWord } from '../../../../../shared/platform/computerWord';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly deleted: DeletedBranch;
  readonly freedBytes: number | null;
  readonly isAutomatic: boolean;
};

export const DeletedLine = ({ sessionId, mountId, deleted, freedBytes, isAutomatic }: Props) => {
  const [isRestoring, setIsRestoring] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const undo = (): void => {
    setIsRestoring(true);
    setFailure(null);
    restoreFolderAndBranch({
      getState: useAppStore.getState,
      sessionId,
      mountId,
      deletedId: deleted.id,
    })
      .catch((error: unknown) => setFailure(formatError(error)))
      .finally(() => setIsRestoring(false));
  };
  const isBranchBack = deleted.restoredAt !== null;
  const freed = freedBytes === null ? '' : ` ${formatBytes({ bytes: freedBytes })} free again.`;
  const how =
    isAutomatic && !handDeletedMounts.has(mountId) ? ' Your after-merge setting does this.' : '';
  const where = deleted.onOrigin
    ? `on this ${computerWord()} and on origin`
    : `on this ${computerWord()}`;
  const line = isBranchBack
    ? `${deleted.branch} is back. Its folder isn't on this ${computerWord()}.`
    : `Deleted the folder and ${deleted.branch} ${where}.${freed}${how}`;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-tight px-3 text-meta text-muted-foreground">
      {isBranchBack ? (
        <TriangleAlert size={ICON_SIZE.row} aria-hidden className="shrink-0 text-warning" />
      ) : (
        <Check size={ICON_SIZE.row} aria-hidden className="shrink-0 text-success" />
      )}
      <span role="status" className="min-w-0">
        {line}
      </span>
      <Button size="xs" variant="ghost" isBusy={isRestoring} onClick={undo}>
        {isBranchBack ? NAMES.retry : 'Undo'}
      </Button>
      {failure === null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title={isBranchBack ? "Couldn't make the folder" : "Couldn't bring it back"}
          body={failure}
        />
      )}
    </div>
  );
};
