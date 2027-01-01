import type { FolderGitProbe } from '@goodboy/types';
import type { FolderGitRow } from './folderGitRowOf';

export type FolderGitAction = 'track' | 'publish' | 'branches' | 'keep' | 'use-repository';

type Params = {
  readonly row: FolderGitRow;
  readonly probe: FolderGitProbe | null;
};

export const folderGitActionsOf = ({ row, probe }: Params): ReadonlyArray<FolderGitAction> => {
  switch (row) {
    case 'hidden':
      return [];
    case 'no-git':
    case 'no-commits':
      return ['track', 'publish'];
    case 'in-place':
      return probe?.hasRemoteBranch === true ? ['branches'] : ['publish', 'branches'];
    case 'inside':
      return ['use-repository'];
    case 'local':
      return ['publish', 'keep'];
    default: {
      const exhaustive: never = row;
      return exhaustive;
    }
  }
};
