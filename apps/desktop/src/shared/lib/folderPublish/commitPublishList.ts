import type { FirstCommit, FirstCommitAuthor } from '@goodboy/types';
import { invokeCommand } from '../invokeCommand';

type Params = {
  readonly path: string;
  readonly listId: string;
  readonly include: ReadonlyArray<string>;
  readonly leaveOut: ReadonlyArray<string>;
  readonly message: string;
  readonly author?: Readonly<Pick<FirstCommitAuthor, 'name' | 'email'>>;
};

export const commitPublishList = ({ author, ...list }: Params): Promise<FirstCommit> =>
  invokeCommand<FirstCommit>('folder_git_commit_all', {
    args: { ...list, ...(author !== undefined && { author }) },
  });
