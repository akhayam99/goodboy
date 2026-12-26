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
          ? 'Relink this folder in workspace settings.'
          : 'Relink these folders in workspace settings.',
    };
  }
  return {
    title: 'This folder needs a git repository with one commit first',
    description: entries.some(({ status }) => status?.state === 'unborn')
      ? 'Sessions branch from the latest commit, and this repository has none yet.'
      : 'Sessions branch from the latest commit. Add another folder in workspace settings, or track this one with git there.',
  };
};
