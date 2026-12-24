import { parsedReplyVoiceOf } from './parsedReplyVoiceOf';
import type { ReplyVoice } from './replyTypes';

type Params = {
  readonly value: unknown;
};

export const parsedReplyVoiceListOf = ({ value }: Params): ReadonlyArray<ReplyVoice> =>
  Array.isArray(value)
    ? value.flatMap((entry: unknown) => parsedReplyVoiceOf({ value: entry }) ?? [])
    : [];
