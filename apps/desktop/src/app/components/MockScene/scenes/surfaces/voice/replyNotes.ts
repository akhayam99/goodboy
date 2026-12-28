import type { ReplyNote } from '../../../../../../features/voice/reply/replyTypes';

const CALL = {
  isRecording: false,
  isQuestion: false,
  app: 'Acme Meet',
  isOnSpeakers: false,
} as const;

export const REPLY_NOTES = {
  silent: { ...CALL, kind: 'silent' },
  recording: { ...CALL, kind: 'silent', isRecording: true, app: null },
  question: { ...CALL, kind: 'silent', isQuestion: true },
  heard: { ...CALL, kind: 'heard' },
  speakers: { ...CALL, kind: 'heard', isOnSpeakers: true },
} as const satisfies Readonly<Record<string, ReplyNote>>;
