import type { FolderGitProbe } from '@goodboy/types';
import { computerWord } from '../../../../shared/platform/computerWord';
import { pluralize } from '../../../../shared/utils/pluralize';
import type { FolderGitRow } from './folderGitRowOf';

type Params = {
  readonly row: FolderGitRow;
  readonly probe: FolderGitProbe | null;
};

export const folderGitSubline = ({ row, probe }: Params): string | null => {
  switch (row) {
    case 'hidden':
      return null;
    case 'no-git':
      return 'No git yet.';
    case 'no-commits':
      return 'No commits yet.';
    case 'inside':
      return `Inside the repository at ${probe?.rootPath ?? 'a parent folder'}. Agents edit only this folder.`;
    case 'in-place':
    case 'local':
      return probe === null || probe.hasRemoteBranch
        ? null
        : `${pluralize(probe.commitCount, 'commit')}, on this ${computerWord()} only.`;
    default: {
      const exhaustive: never = row;
      return exhaustive;
    }
  }
};
