import { parsedReplyNoteOf } from './parsedReplyNoteOf';
import { REPLY_SPEECH_STATES, type ReplySpeech } from './replyTypes';

type Params = {
  readonly value: unknown;
};

export const parsedReplySpeechOf = ({ value }: Params): ReplySpeech | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const replyId: unknown = Reflect.get(value, 'replyId');
  const said: unknown = Reflect.get(value, 'state');
  const state = REPLY_SPEECH_STATES.find((known) => known === said);
  if (typeof replyId !== 'string' || state === undefined) {
    return null;
  }
  return { replyId, state, note: parsedReplyNoteOf({ value: Reflect.get(value, 'note') }) };
};
