import type { FirstCommit, FirstCommitAuthor } from '@goodboy/types';
import { invokeCommand } from '../invokeCommand';
import type { LookedAt } from './publishPlan';

type Params = {
  readonly path: string;
  readonly listId: string;
  readonly include: ReadonlyArray<string>;
  readonly leaveOut: ReadonlyArray<string>;
  readonly lookedAt: ReadonlyArray<LookedAt>;
  readonly message: string;
  readonly author?: Readonly<Pick<FirstCommitAuthor, 'name' | 'email'>>;
};

export type AgreedCommit = FirstCommit & Readonly<{ lookedAt: ReadonlyArray<LookedAt> }>;

export const commitPublishList = ({ author, ...list }: Params): Promise<AgreedCommit> =>
  invokeCommand<AgreedCommit>('folder_git_commit_all', {
    args: { ...list, ...(author !== undefined && { author }) },
  });
