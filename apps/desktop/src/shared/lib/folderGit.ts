import type { FirstCommit, FirstCommitPlan, FolderGitProbe } from '@goodboy/types';
import { invokeCommand } from './invokeCommand';

type PathParams = {
  readonly path: string;
};

type MakeFirstCommitParams = {
  readonly path: string;
  readonly include: ReadonlyArray<string>;
};

type CommitFolderParams = {
  readonly path: string;
  readonly include: ReadonlyArray<string>;
  readonly leaveOut: ReadonlyArray<string>;
  readonly message: string;
  readonly author?: Readonly<{ name: string; email: string }>;
};

export const firstCommitPlan = ({ path }: PathParams): Promise<FirstCommitPlan> =>
  invokeCommand<FirstCommitPlan>('folder_git_first_commit_plan', { path });

export const makeFirstCommit = ({ path, include }: MakeFirstCommitParams): Promise<FirstCommit> =>
  invokeCommand<FirstCommit>('folder_git_make_first_commit', { args: { path, include } });

export const folderPublishPlan = ({ path }: PathParams): Promise<FirstCommitPlan> =>
  invokeCommand<FirstCommitPlan>('folder_git_publish_plan', { path });

export const commitFolder = ({
  path,
  include,
  leaveOut,
  message,
  author,
}: CommitFolderParams): Promise<FirstCommit> =>
  invokeCommand<FirstCommit>('folder_git_commit_all', {
    args: { path, include, leaveOut, message, ...(author !== undefined && { author }) },
  });

export const folderGitProbe = ({ path }: PathParams): Promise<FolderGitProbe> =>
  invokeCommand<FolderGitProbe>('folder_git_probe', { path });

export const gitAuthorName = ({ path }: PathParams): Promise<string | null> =>
  invokeCommand<string | null>('folder_git_author_name', { path });
