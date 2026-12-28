import type { ReplyNote } from './replyTypes';

type Params = {
  readonly note: ReplyNote;
};

export const replyNoteLineOf = ({ note }: Params): string => {
  const call = note.app === null ? 'call' : `call on ${note.app}`;
  if (note.kind === 'heard') {
    const reach = note.isOnSpeakers
      ? 'through your microphone'
      : 'if you share audio or use speakers';
    return `You're in a ${call}. They can hear this ${reach}.`;
  }
  if (note.kind === 'was-heard') {
    const reach = note.isOnSpeakers
      ? 'through your microphone'
      : 'if you shared audio or used speakers';
    return `You were in a ${call}. They could hear this ${reach}.`;
  }
  const opening = note.kind === 'cut' ? 'Stopped' : 'Silent';
  if (note.isRecording) {
    return `${opening}, a meeting was being recorded.`;
  }
  return note.isQuestion
    ? `${opening}, someone in your ${call} could have answered.`
    : `${opening}, you were in a ${call}.`;
};
