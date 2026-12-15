import type { AgentId } from '@goodboy/types';
import type { AgentKind } from '../../session/agent-kind';

export type MentionCandidate = {
  readonly id: AgentId;
  readonly kind: AgentKind;
  readonly isRunning: boolean;
};
