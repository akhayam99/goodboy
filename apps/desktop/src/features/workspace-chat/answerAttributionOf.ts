import type { ChatMessage } from '@goodboy/types';
import { attributionOf, type Attribution } from '../chat/utils/attributionOf';
import { formatDuration } from '../../shared/utils/time/formatDuration';

type Params = {
  readonly message: ChatMessage;
};

export type AnswerAttribution = Attribution & {
  readonly time: string | null;
};

export const answerAttributionOf = ({ message }: Params): AnswerAttribution | null => {
  const attribution = attributionOf({
    provider: message.provider,
    model: message.model,
    effort: message.effort,
    route: message.route,
  });
  if (attribution === null) {
    return null;
  }
  const durationMs = Math.max(0, Date.parse(message.updatedAt) - Date.parse(message.createdAt));
  return {
    ...attribution,
    time: message.status === 'streaming' ? null : formatDuration({ durationMs }),
  };
};
