import type { MountId, ProjectId } from '@goodboy/types';
import type { SessionWorktree } from '@goodboy/db';
import type { buildSessionProjectMounts } from '../worktrees/buildSessionProjectMounts';

type RepairedDestination = {
  readonly mountId: MountId;
  readonly projectId: ProjectId;
};

export type SessionMountHydration = {
  readonly rows: ReadonlyArray<SessionWorktree>;
  readonly mounts: ReturnType<typeof buildSessionProjectMounts>;
  readonly activeMount: MountId | undefined;
  readonly activeProject: ProjectId | undefined;
  readonly branch: string | undefined;
  readonly repair: RepairedDestination | undefined;
  readonly isActiveProjectInvalid: boolean;
};

export type MountRecords = {
  sessionWorktrees: Record<string, ReadonlyArray<string>>;
  sessionWorktreeRecords: Record<string, ReadonlyArray<SessionWorktree>>;
  sessionProjectMounts: Record<string, ReturnType<typeof buildSessionProjectMounts>>;
  sessionActiveProject: Record<string, ProjectId>;
  sessionActiveMount: Record<string, MountId | null>;
  sessionBranches: Record<string, string>;
};
