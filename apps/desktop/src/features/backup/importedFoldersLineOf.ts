import type { ConfigBundleImportResult } from '@goodboy/types';
import { pluralize } from '../../shared/utils/pluralize';
import { folderHolderLineOf } from './folderHolderLineOf';
import { computerWord } from '../../shared/platform/computerWord';

type Params = {
  readonly result: ConfigBundleImportResult;
};

export const importedFoldersLineOf = ({ result }: Params): string | null => {
  const { heldFolders, stats } = result;
  const missing = stats.unresolvedProjects - heldFolders.length;
  const [first] = heldFolders;
  const missingLine =
    missing <= 0
      ? null
      : `${pluralize(missing, 'folder')} of the backup ${missing === 1 ? "isn't" : "aren't"} on this ${computerWord()}.`;
  const heldLine =
    first === undefined
      ? null
      : heldFolders.length === 1
        ? `${first.name} ${folderHolderLineOf({ holder: first.holder })}.`
        : `${pluralize(heldFolders.length, 'folder')} stay out: they belong to other workspaces.`;
  const lines = [missingLine, heldLine].filter((line) => line !== null);
  return lines.length === 0 ? null : lines.join(' ');
};
