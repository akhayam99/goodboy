import type { StorageFolder } from '../../store/slices/storage/types';

type Params = {
  readonly folder: StorageFolder;
};

type FolderForgetCopy = {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
};

export const folderForgetCopyOf = ({ folder }: Params): FolderForgetCopy => {
  const branch =
    folder.branch === ''
      ? 'Git stops listing it.'
      : `You can use ${folder.branch} again, with all its commits.`;
  const session = folder.origin === 'in-use' ? ' The session stays, without this folder.' : '';
  return {
    title: 'Forget this worktree?',
    description: `${branch}${session} The files on its disk stay there.`,
    confirmLabel: 'Forget worktree',
  };
};
