import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { resetBackupExport } from './resetBackupExport';
import { resetBackupImport } from './resetBackupImport';
import { setBackupExportGroup } from './setBackupExportGroup';
import { setBackupFindingIncluded } from './setBackupFindingIncluded';
import { setBackupImportWildcardConsent } from './setBackupImportWildcardConsent';
import { backupInitialState } from './state';

export const createBackupSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't open the backup",
    load: async () => (await import('./backupActions')).createBackupActions({ set, get }),
  });
  return {
    ...backupInitialState,
    setBackupExportGroup: setBackupExportGroup({ set, get }),
    loadBackupExportPreview: later((actions) => actions.loadBackupExportPreview),
    setBackupFindingIncluded: setBackupFindingIncluded({ set, get }),
    writeBackupExport: later((actions) => actions.writeBackupExport),
    resetBackupExport: resetBackupExport({ set }),
    chooseBackupImportFile: later((actions) => actions.chooseBackupImportFile),
    loadBackupImportPreview: later((actions) => actions.loadBackupImportPreview),
    chooseBackupImportProjectParent: later((actions) => actions.chooseBackupImportProjectParent),
    setBackupImportWorkspaceTarget: later((actions) => actions.setBackupImportWorkspaceTarget),
    setBackupImportWildcardConsent: setBackupImportWildcardConsent({ set }),
    applyBackupImport: later((actions) => actions.applyBackupImport),
    resetBackupImport: resetBackupImport({ set }),
  };
};
