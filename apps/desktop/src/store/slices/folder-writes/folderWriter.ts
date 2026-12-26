import type { AgentId, SessionId } from '@goodboy/types';

export type FolderWriter = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly name: string;
};
