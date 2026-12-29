import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';

export type ReplyVoice = {
  readonly language: string;
  readonly voice: string;
  readonly model: ModelStatus;
};

export type ReplyVoices = {
  readonly isSupported: boolean;
  readonly voices: ReadonlyArray<ReplyVoice>;
};

export const REPLY_SPEECH_STATES = [
  'loading',
  'speaking',
  'finished',
  'stopped',
  'failed',
] as const;

export const REPLY_NOTE_KINDS = ['silent', 'cut', 'heard', 'was-heard'] as const;

export type ReplyNote = {
  readonly kind: (typeof REPLY_NOTE_KINDS)[number];
  readonly isRecording: boolean;
  readonly isQuestion: boolean;
  readonly app: string | null;
  readonly isOnSpeakers: boolean;
};

export type ReplySpeech = {
  readonly replyId: string;
  readonly state: (typeof REPLY_SPEECH_STATES)[number];
  readonly note?: ReplyNote | null;
};

export type ReplyTold = {
  readonly key: string;
  readonly note: ReplyNote;
};

export type ReplySpeaking = {
  readonly replyId: string;
  readonly key: string;
};
