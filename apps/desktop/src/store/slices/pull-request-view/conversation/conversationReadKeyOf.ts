import type { ConversationTargetParams } from './types';

type Params = Pick<ConversationTargetParams, 'mountId' | 'prNumber'>;

export const conversationReadKeyOf = ({ mountId, prNumber }: Params): string =>
  `conversation:${mountId}:${prNumber}`;
