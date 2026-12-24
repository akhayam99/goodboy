import { parsedReplyVoiceOf } from './parsedReplyVoiceOf';
import type { ReplyVoices } from './replyTypes';

type Params = {
  readonly value: unknown;
};

export const parsedReplyVoicesOf = ({ value }: Params): ReplyVoices | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const support: unknown = Reflect.get(value, 'support');
  const voices: unknown = Reflect.get(value, 'voices');
  if ((support !== 'supported' && support !== 'unsupported') || !Array.isArray(voices)) {
    return null;
  }
  return {
    isSupported: support === 'supported',
    voices: voices.flatMap((entry: unknown) => parsedReplyVoiceOf({ value: entry }) ?? []),
  };
};
