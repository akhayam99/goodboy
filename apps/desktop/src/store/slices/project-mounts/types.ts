import type {
  MountBranchResolution,
  MountId,
  ProjectId,
  SessionId,
  SessionMountView,
  WorktreeInspection,
} from '@goodboy/types';

export type { SetFn, GetFn } from '../../slice-types';

export type EnsureProjectMountedInput = {
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
  readonly reason: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
  readonly mountId?: MountId;
  readonly requestId?: string;
  readonly branch?: string;
  readonly dirName?: string;
  readonly restore?: MountRestoreTarget;
  readonly isReadyForAgent?: boolean;
};

export type MountRestoreTarget = {
  readonly branch: string;
  readonly worktreePath: string | null;
};

export type EnsureProjectMountedResult =
  | Readonly<{
      status: 'created';
      createdMountId: MountId;
      mountIds: ReadonlyArray<MountId>;
    }>
  | Readonly<{ status: 'already-mounted'; mountIds: ReadonlyArray<MountId> }>
  | Readonly<{ status: 'in-place'; mountIds: ReadonlyArray<MountId> }>;

export type ForkMountInput = {
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
  readonly requestId?: string;
  readonly branch?: string;
  readonly baseBranch?: string;
  readonly mountName?: string;
  readonly adoptExistingBranch?: boolean;
  readonly isNameExact?: boolean;
  readonly isReadyForAgent?: boolean;
  readonly taskIdentifier?: string;
  readonly taskTitle?: string;
};

export type SwitchMountInput = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly branch: string;
  readonly createNew?: boolean;
  readonly requestId?: string;
};

export type RenameMountBranchInput = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly from: string;
  readonly to: string;
};

export type AttachMountInput = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly requestId?: string;
  readonly expectedRevision?: number;
  readonly canFetchRemote?: boolean;
  readonly fallbackRef?: string;
};

export type UnmountMountInput = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly keepDirectory?: boolean;
  readonly requestId?: string;
  readonly isRemovalRequired?: boolean;
  readonly onKeptFolder?: 'detach' | 'refuse';
  readonly isByLead?: boolean;
};

export type MountKeyInput = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export type SessionKeyInput = {
  readonly sessionId: SessionId;
};

export type ResolveMountBranchInput = MountKeyInput & {
  readonly resolution: MountBranchResolution;
};

export type UnmountMountResult = {
  readonly mount: SessionMountView;
  readonly kept: boolean;
  readonly reason: string | null;
};

export type InspectMountResult = {
  readonly mount: SessionMountView;
  readonly inspection: WorktreeInspection;
};
