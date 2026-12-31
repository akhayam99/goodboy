import type { FirstCommitAuthor, FirstCommitPlan, ProjectId } from '@goodboy/types';
import type { GithubRepoVisibility } from '@goodboy/core/github';

export type PublishRemote =
  | {
      readonly kind: 'github';
      readonly name: string;
      readonly visibility: GithubRepoVisibility;
      readonly owner: string | null;
    }
  | { readonly kind: 'address'; readonly url: string };

export type PublishStep =
  'read' | 'commit' | 'create' | 'link' | 'check' | 'push' | 'head' | 'finish';

export type PublishFailure = {
  readonly kind: 'failed';
  readonly step: PublishStep;
  readonly message: string;
  readonly remoteUrl: string | null;
};

export type PublishResult =
  | { readonly kind: 'published'; readonly remoteUrl: string }
  | { readonly kind: 'changed'; readonly plan: FirstCommitPlan }
  | PublishFailure;

export type PublishProjectParams = {
  readonly projectId: ProjectId;
  readonly remote: PublishRemote;
  readonly plan: FirstCommitPlan;
  readonly include: ReadonlyArray<string>;
  readonly leaveOut: ReadonlyArray<string>;
  readonly author?: Readonly<Pick<FirstCommitAuthor, 'name' | 'email'>>;
  readonly from?: 'push' | 'finish';
};
