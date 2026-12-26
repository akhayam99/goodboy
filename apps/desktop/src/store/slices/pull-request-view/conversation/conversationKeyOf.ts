import type { ConversationTargetParams } from './types';

export const conversationKeyOf = ({
  sessionId,
  mountId,
  prNumber,
}: ConversationTargetParams): string => `${sessionId}:${mountId}:${prNumber}`;
