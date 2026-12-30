import type { SliceDeps } from '../../slice-types';
import { loadBackupExportPreview, writeBackupExport } from './exportActions';
import {
  applyBackupImport,
  chooseBackupImportFile,
  chooseBackupImportProjectParent,
  loadBackupImportPreview,
  setBackupImportWorkspaceTarget,
} from './importActions';

export const createBackupActions = ({ set, get }: SliceDeps) => ({
  loadBackupExportPreview: loadBackupExportPreview(set, get),
  writeBackupExport: writeBackupExport(set, get),
  chooseBackupImportFile: chooseBackupImportFile(set, get),
  loadBackupImportPreview: loadBackupImportPreview(set, get),
  chooseBackupImportProjectParent: chooseBackupImportProjectParent(set, get),
  setBackupImportWorkspaceTarget: setBackupImportWorkspaceTarget(set, get),
  applyBackupImport: applyBackupImport(set, get),
});
