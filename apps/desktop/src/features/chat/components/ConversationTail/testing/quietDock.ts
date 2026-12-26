import type { ConversationTailSlots } from '../conversationTailSlots';

export const QUIET_DOCK: ConversationTailSlots = {
  slot: null,
  lead: null,
  hasAsks: false,
  live: { phrase: 'Thinking', startedAt: null, waitingFor: null, stepAgentId: null },
  stop: null,
  failure: null,
};
