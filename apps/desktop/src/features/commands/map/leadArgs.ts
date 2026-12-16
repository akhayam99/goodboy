import type { AgentId, SessionId } from '@goodboy/types';

export type LeadArgs = {
  readonly session: SessionId;
  readonly lead: AgentId;
};
