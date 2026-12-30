import type { ExportGroups } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly group: keyof ExportGroups;
  readonly isOn: boolean;
};

export const setBackupExportGroup =
  ({ set, get }: SliceDeps) =>
  ({ group, isOn }: Params): void => {
    set({ backupExportGroups: { ...get().backupExportGroups, [group]: isOn } });
    void get().loadBackupExportPreview();
  };
