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

export type ReplySpeechState = 'loading' | 'speaking' | 'finished' | 'stopped' | 'failed';

export type ReplySpeech = {
  readonly replyId: string;
  readonly state: ReplySpeechState;
  readonly reason?: string;
};
