import type { ProjectId, WorkspaceId } from '@goodboy/types';
import type { PullOutcome } from '../../../features/workspace/pullBase/pullBaseInRepos';
import type { RepoPull } from './state';

export type { GetFn, SetFn } from '../../slice-types';

type CheckRepoDivergenceParams = {
  readonly workspaceId: WorkspaceId;
  readonly maxAgeMs: number;
};

export type CheckOutcome = 'checked' | 'skipped';

type PullRepoBasesParams = {
  readonly workspaceId: WorkspaceId;
  readonly projectIds: ReadonlyArray<ProjectId>;
};

type FollowRepoPullParams = {
  readonly projectId: ProjectId;
  readonly pull: RepoPull | null;
};

export type RepoDivergenceSlice = {
  checkRepoDivergence(params: CheckRepoDivergenceParams): Promise<CheckOutcome>;
  pullRepoBases(params: PullRepoBasesParams): Promise<ReadonlyArray<PullOutcome>>;
  followRepoPull(params: FollowRepoPullParams): Promise<void>;
};
