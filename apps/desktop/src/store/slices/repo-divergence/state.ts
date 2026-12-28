import type { BaseDivergence, ProjectId, WorkspaceId } from '@goodboy/types';

export type RepoPull =
  | { readonly kind: 'pulling'; readonly behind: number }
  | {
      readonly kind: 'refused';
      readonly behind: number;
      readonly reason: string;
      readonly gitWords: string | null;
      readonly isPassing: boolean;
    };

export type RepoDivergenceState = {
  readonly repoDivergence: Readonly<Record<ProjectId, BaseDivergence>>;
  readonly repoCheckInFlight: Readonly<Record<WorkspaceId, boolean>>;
  readonly repoCheckedAt: Readonly<Record<WorkspaceId, number>>;
  readonly repoPull: Readonly<Record<ProjectId, RepoPull>>;
};

export const repoDivergenceInitialState: RepoDivergenceState = {
  repoDivergence: {},
  repoCheckInFlight: {},
  repoCheckedAt: {},
  repoPull: {},
};
