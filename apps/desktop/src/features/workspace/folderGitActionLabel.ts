import type { FolderGitAction } from './components/TrackWithGitFlow/folderGitActionsOf';

export const FOLDER_GIT_ACTION_LABEL: Readonly<Record<FolderGitAction, string>> = {
  track: 'Track with git',
  publish: 'Publish',
  branches: 'Work on branches',
  keep: 'Keep editing in place',
  'use-repository': 'Use the repository',
};
