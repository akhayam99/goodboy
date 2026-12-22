import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { StorageFolder } from '../../../../store/slices/storage/types';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { folderRemoveCopyOf, type RemoveIntent } from '../../folderRemoveCopyOf';
import { useStorageRun } from '../../hooks/useStorageRun';

type Props = {
  readonly folder: StorageFolder;
  readonly intent: RemoveIntent;
  readonly onClose: () => void;
};

export const RowRemoveConfirm = ({ folder, intent, onClose }: Props) => {
  const removeStorageFolders = useAppStore((state) => state.removeStorageFolders);
  const { isBusy, start } = useStorageRun({ key: `storage:${folder.path}` });
  const copy = folderRemoveCopyOf({ folder, intent });

  const onConfirm = async () => {
    const isDone = await start({
      actionId: 'storage.remove',
      failureTitle: "Couldn't remove this folder",
      task: () => removeStorageFolders({ paths: [folder.path], mode: copy.mode }),
    });
    if (isDone) {
      onClose();
    }
  };

  return (
    <div role="group" aria-label={copy.title} className="flex min-w-0 flex-1 items-center gap-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-foreground">{copy.title}</span>
        <span className="truncate text-meta text-muted-foreground">{copy.description}</span>
      </span>
      <Button size="sm" variant="ghost" disabled={isBusy} onClick={onClose}>
        Cancel
      </Button>
      <Button
        size="sm"
        variant="secondary"
        intent={actionIntentOf({ verb: 'remove' })}
        isBusy={isBusy}
        busyLabel="Removing"
        autoFocus
        onClick={() => void onConfirm()}
      >
        {copy.confirmLabel}
      </Button>
    </div>
  );
};
