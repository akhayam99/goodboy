import type { AutoLevel } from '@goodboy/core/auto';
import type {
  ClaudePermissionMode,
  ContextSlot,
  ProjectId,
  SessionDecision,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';

type SessionParams = {
  readonly sessionId: SessionId;
};

export type LeadStartTask = Readonly<{
  workspaceId: WorkspaceId;
  slots: ReadonlyArray<ContextSlot>;
  decisions: ReadonlyArray<SessionDecision>;
  projectIds: ReadonlyArray<ProjectId>;
}>;

type CreateParams = {
  readonly workspaceId: WorkspaceId;
  readonly goal: string;
  readonly projectIds: ReadonlyArray<ProjectId>;
};

export type LeadCarry = Readonly<{
  level: AutoLevel | null;
  mode: ClaudePermissionMode | null;
  limitUsd: number | null;
  guidance: string | null;
}>;

type StartParams = {
  readonly sessionId: SessionId;
  readonly ask: string;
  readonly carried: string;
  readonly carry: LeadCarry;
};

export type LeadStartPorts = Readonly<{
  taskOf: (params: SessionParams) => LeadStartTask | null;
  carryOf: (params: SessionParams) => Promise<LeadCarry>;
  createTask: (params: CreateParams) => Promise<SessionId>;
  startLead: (params: StartParams) => Promise<void>;
  discardTask: (params: SessionParams) => Promise<void>;
  openTask: (params: SessionParams) => void;
}>;
