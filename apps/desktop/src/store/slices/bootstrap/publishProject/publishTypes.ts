import type { FirstCommitAuthor, ProjectId } from '@goodboy/types';
import type { GithubRepoVisibility } from '@goodboy/core/github';
import type { LookedAt, PublishPlan } from '../../../../shared/lib/folderPublish/publishPlan';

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
  readonly commit?: string;
  readonly lookedAt?: ReadonlyArray<LookedAt>;
};

export type PublishListChanged = {
  readonly kind: 'changed';
  readonly plan: PublishPlan;
  readonly wasCommitted: boolean;
  readonly remoteUrl: string | null;
};

export type PublishResult =
  { readonly kind: 'published'; readonly remoteUrl: string } | PublishListChanged | PublishFailure;

export type PublishProjectParams = {
  readonly projectId: ProjectId;
  readonly remote: PublishRemote;
  readonly plan: PublishPlan;
  readonly include: ReadonlyArray<string>;
  readonly leaveOut: ReadonlyArray<string>;
  readonly lookedAt: ReadonlyArray<LookedAt>;
  readonly author?: Readonly<Pick<FirstCommitAuthor, 'name' | 'email'>>;
  readonly commit?: string;
  readonly from?: 'push' | 'finish';
};
