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

export type ReplySpeech = {
  readonly replyId: string;
  readonly state: (typeof REPLY_SPEECH_STATES)[number];
};

export type ReplySpeaking = {
  readonly replyId: string;
  readonly key: string;
};
