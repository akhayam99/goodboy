import type { ReplyNote } from './replyTypes';

type Params = {
  readonly note: ReplyNote;
};

export const replyNoteLineOf = ({ note }: Params): string => {
  const place = note.app === null ? "you're in a call" : `you're in a call on ${note.app}`;
  if (note.kind === 'heard') {
    const reach = note.isOnSpeakers
      ? 'They can hear this through your microphone.'
      : 'If you share audio, they hear this.';
    return `Y${place.slice(1)}. ${reach}`;
  }
  const opening = note.kind === 'cut' ? 'Stopped' : 'Silent';
  return `${opening}, ${note.isRecording ? 'this meeting is being recorded' : place}.`;
};
