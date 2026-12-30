import type { SliceDeps } from '../../slice-types';

export const resetBackupImport =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  (): void => {
    set({
      backupImportPath: null,
      backupImportProjectParent: null,
      backupImportPreview: null,
      backupImportWorkspaceTargets: {},
      hasBackupImportWildcardConsent: false,
      backupImportPhase: 'idle',
      backupImportResult: null,
    });
  };
