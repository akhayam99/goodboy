import type { AgentId, IsoDateTime } from '@goodboy/types';
import type { StopPhase } from '../hooks/useAgentStop';

export type ConversationShow = Readonly<{
  label: string;
  run: () => void;
}>;

export type ConversationStop = Readonly<{
  label: string;
  phase: StopPhase;
  sentence: string | null;
  stop: () => void;
  isButtonInHead?: boolean;
  extras?: ReadonlyArray<ConversationShow>;
}>;

export type ConversationLive = Readonly<{
  phrase: string;
  startedAt: IsoDateTime | null;
  waitingFor: string | null;
  stepAgentId: AgentId | null;
}>;
