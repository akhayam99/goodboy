import { invokeCommand } from '../../shared/lib/invokeCommand';
import { save, open } from '@tauri-apps/plugin-dialog';
import type {
  ExportGroups,
  ExportPreview,
  ImportPreview,
  ConfigBundleImportResult,
} from '@goodboy/types';

export const chooseExportFile = async (): Promise<string | null> => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const defaultPath = `goodboy-setup-${timestamp}.json`;
  const filePath = await save({
    defaultPath,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  return filePath ?? null;
};

export const chooseImportFile = async (): Promise<string | null> => {
  const result = await open({
    filters: [{ name: 'JSON', extensions: ['json'] }],
    multiple: false,
    directory: false,
  });
  const filePath = Array.isArray(result) ? result[0] : result;
  return filePath ?? null;
};

type ExportPreviewParams = {
  readonly groups: ExportGroups;
};

export const configExportPreview = async ({
  groups,
}: ExportPreviewParams): Promise<ExportPreview> => {
  return invokeCommand<ExportPreview>('config_export_preview', { groups });
};

type ExportWriteParams = {
  readonly path: string;
  readonly groups: ExportGroups;
  readonly leaveOut: ReadonlyArray<string>;
};

export const configExportWrite = async ({
  path,
  groups,
  leaveOut,
}: ExportWriteParams): Promise<void> => {
  await invokeCommand<void>('config_export_write', { path, groups, leaveOut });
};

export type ImportWorkspaceTargets = Readonly<Record<string, string | null>>;

type ImportPreviewParams = {
  readonly path: string;
  readonly projectParent: string | null;
  readonly workspaceTargets: ImportWorkspaceTargets;
};

export const configImportPreview = async ({
  path,
  projectParent,
  workspaceTargets,
}: ImportPreviewParams): Promise<ImportPreview> => {
  return invokeCommand<ImportPreview>('config_import_preview', {
    path,
    projectParent,
    workspaceTargets,
  });
};

type ImportApplyParams = {
  readonly path: string;
  readonly workspaceTargets: ImportWorkspaceTargets;
  readonly resolvedProjectPaths: Readonly<Record<string, string>>;
  readonly expectedSha256: string;
  readonly hasWildcardConsent: boolean;
};

export const configImportApply = async ({
  path,
  workspaceTargets,
  resolvedProjectPaths,
  expectedSha256,
  hasWildcardConsent,
}: ImportApplyParams): Promise<ConfigBundleImportResult> => {
  return invokeCommand<ConfigBundleImportResult>('config_import_apply', {
    path,
    workspaceTargets,
    resolvedProjectPaths,
    expectedSha256,
    acceptWildcardAllow: hasWildcardConsent,
  });
};
