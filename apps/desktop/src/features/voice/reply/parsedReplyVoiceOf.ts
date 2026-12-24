import { parsedModelStatusOf } from '../../../shared/speechModel/parsedModelStatusOf';
import type { ReplyVoice } from './replyTypes';

type Params = {
  readonly value: unknown;
};

export const parsedReplyVoiceOf = ({ value }: Params): ReplyVoice | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const language: unknown = Reflect.get(value, 'language');
  const voice: unknown = Reflect.get(value, 'voice');
  const model = parsedModelStatusOf({ value: Reflect.get(value, 'model') });
  if (typeof language !== 'string' || typeof voice !== 'string' || model === null) {
    return null;
  }
  return { language, voice, model };
};
