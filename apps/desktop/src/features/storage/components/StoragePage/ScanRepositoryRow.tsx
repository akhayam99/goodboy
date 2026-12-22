import { Plus } from '@goodboy/ui/icons';
import { BandRow, Button, ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../../../store';

import { usePickFolder } from '../../../../shared/hooks/usePickFolder';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useStorageRun } from '../../hooks/useStorageRun';

export const ScanRepositoryRow = () => {
  const scanStorageRepository = useAppStore((state) => state.scanStorageRepository);
  const pickFolder = usePickFolder();
  const { isBusy, start } = useStorageRun({ key: 'storage:scan' });

  const onScan = async () => {
    const picked = await pickFolder();
    if (picked === null) {
      return;
    }
    await start({
      actionId: 'storage.scan',
      failureTitle: "Couldn't scan that repository",
      recovery: READ_FAILED,
      task: () => scanStorageRepository({ repoRoot: picked }),
    });
  };

  return (
    <BandRow>
      <span className="min-w-0 flex-1 text-meta text-faint-foreground">
        A repository from a workspace you removed?
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void onScan()}
        isBusy={isBusy}
        busyLabel="Scanning"
      >
        <Plus size={ICON_SIZE.row} aria-hidden />
        Scan another repository
      </Button>
    </BandRow>
  );
};
