import type { SliceDeps } from '../../slice-types';

export const resetBackupExport =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  (): void => {
    set({ backupExportPhase: 'idle', backupExportError: null, backupExportedPath: null });
  };
