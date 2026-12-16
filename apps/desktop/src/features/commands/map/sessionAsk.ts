import type { AgentId } from '@goodboy/types';
import type { OpenPermissionAsk } from '../../permissions/openPermissionAsksOf';

export type SessionAsk = {
  readonly agentId: AgentId;
  readonly ask: OpenPermissionAsk;
};
