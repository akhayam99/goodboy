import { REPLY_NOTE_KINDS, type ReplyNote } from './replyTypes';

type Params = {
  readonly value: unknown;
};

export const parsedReplyNoteOf = ({ value }: Params): ReplyNote | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const said: unknown = Reflect.get(value, 'kind');
  const app: unknown = Reflect.get(value, 'app');
  const kind = REPLY_NOTE_KINDS.find((known) => known === said);
  if (kind === undefined) {
    return null;
  }
  return {
    kind,
    isRecording: Reflect.get(value, 'isRecording') === true,
    isQuestion: Reflect.get(value, 'isQuestion') === true,
    app: typeof app === 'string' && app.trim() !== '' ? app : null,
    isOnSpeakers: Reflect.get(value, 'isOnSpeakers') === true,
  };
};
