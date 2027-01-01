import type { ProjectGitStatusEntry } from '../../../hooks/useProjectGitStatuses';

type Params = {
  readonly entries: ReadonlyArray<ProjectGitStatusEntry>;
};

type BlockedCopy = {
  readonly title: string;
  readonly description: string;
};

export const blockedCopyOf = ({ entries }: Params): BlockedCopy => {
  if (entries.length > 0 && entries.every(({ status }) => status?.state === 'missing')) {
    return {
      title: 'The folder is unreachable',
      description:
        entries.length === 1
          ? 'Relink this folder in Projects.'
          : 'Relink these folders in Projects.',
    };
  }
  return {
    title: 'This folder needs a git repository with one commit first',
    description: 'Set git up for it in Projects, or add another folder.',
  };
};
