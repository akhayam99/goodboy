import { useId, useState } from 'react';
import { Button, FieldError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { StorageFolder } from '../../../../store/slices/storage/types';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { folderForgetCopyOf } from '../../folderForgetCopyOf';
import { useStorageRun } from '../../hooks/useStorageRun';
import { keptReasonPhrase } from '../../storageCopy';

type Props = {
  readonly folder: StorageFolder;
  readonly onClose: () => void;
};

export const FolderForgetConfirm = ({ folder, onClose }: Props) => {
  const forgetAwayFolder = useAppStore((state) => state.forgetAwayFolder);
  const { isBusy, start } = useStorageRun({ key: `storage:${folder.path}` });
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const copy = folderForgetCopyOf({ folder });

  const onConfirm = () => {
    setError(null);
    void start({
      actionId: 'storage.forget',
      failureTitle: "Couldn't forget this worktree",
      task: async () => {
        const outcome = await forgetAwayFolder({ path: folder.path });
        if (outcome.kind === 'removed') {
          onClose();
          return;
        }
        setError(
          outcome.kind === 'failed'
            ? outcome.message
            : `Nothing was forgotten: ${keptReasonPhrase({ reasons: outcome.reasons, message: outcome.message })}.`,
        );
      },
    });
  };

  return (
    <div
      role="group"
      aria-label={copy.title}
      className="flex min-w-0 flex-1 items-center gap-tight"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-foreground">{copy.title}</span>
        <span className="wrap-anywhere text-meta text-muted-foreground">{copy.description}</span>
        {error === null ? null : <FieldError id={errorId} error={error} />}
      </span>
      <Button size="sm" variant="ghost" disabled={isBusy} onClick={onClose}>
        Cancel
      </Button>
      <Button
        size="sm"
        variant="secondary"
        intent={actionIntentOf({ verb: 'forget' })}
        isBusy={isBusy}
        busyLabel="Forgetting"
        autoFocus
        onClick={onConfirm}
      >
        {copy.confirmLabel}
      </Button>
    </div>
  );
};
