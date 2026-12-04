import type { ContextSlot, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';

type SessionParams = {
  readonly sessionId: SessionId;
};

export type LeadStartTask = Readonly<{
  workspaceId: WorkspaceId;
  slots: ReadonlyArray<ContextSlot>;
  projectIds: ReadonlyArray<ProjectId>;
}>;

type CreateParams = {
  readonly workspaceId: WorkspaceId;
  readonly goal: string;
  readonly projectIds: ReadonlyArray<ProjectId>;
};

type StartParams = {
  readonly sessionId: SessionId;
  readonly ask: string;
};

export type LeadStartPorts = Readonly<{
  taskOf: (params: SessionParams) => LeadStartTask | null;
  createTask: (params: CreateParams) => Promise<SessionId>;
  startLead: (params: StartParams) => Promise<void>;
  discardTask: (params: SessionParams) => Promise<void>;
  openTask: (params: SessionParams) => void;
}>;
