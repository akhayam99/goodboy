import type { AgentId, ProviderRunId, SessionId, WorkspaceId } from './ids';

export const LIMIT_CONTINUATION_STATES = ['offered', 'scheduled', 'starting'] as const;

export type LimitContinuationState = (typeof LIMIT_CONTINUATION_STATES)[number];

export type LimitContinuation = Readonly<{
  id: ProviderRunId;
  agentId: AgentId;
  sessionId: SessionId;
  provider: string;
  resetAtMs: number;
  state: LimitContinuationState;
  payload: string;
  automaticStarts: number;
  updatedAtMs: number;
}>;

export type StoredLimitContinuation = LimitContinuation &
  Readonly<{
    isSuperseded: boolean;
    isAgentRunning: boolean;
  }>;

export type LimitContinuationElsewhere = Readonly<{
  id: ProviderRunId;
  sessionId: SessionId;
  agentName: string;
  workspaceId: WorkspaceId;
  workspaceName: string;
}>;
