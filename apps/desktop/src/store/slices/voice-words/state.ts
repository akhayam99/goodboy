export type VoiceWord = {
  readonly word: string;
  readonly isLearned: boolean;
  readonly usedAt: number;
};

export type SeenVoiceWord = {
  readonly word: string;
  readonly at: number;
};

export type VoiceWordsBook = {
  readonly words: ReadonlyArray<VoiceWord>;
  readonly seen: ReadonlyArray<SeenVoiceWord>;
  readonly removed: ReadonlyArray<string>;
};

type VoiceWordsRead = 'unread' | 'ready' | 'failed';

export type VoiceWordHint = {
  readonly word: string;
  readonly field: WeakRef<HTMLElement>;
};

export type VoiceWordsState = {
  readonly voiceWords: ReadonlyArray<VoiceWord>;
  readonly voiceWordsRead: VoiceWordsRead;
  readonly voiceWordHint: VoiceWordHint | null;
};

export const voiceWordsInitialState: VoiceWordsState = {
  voiceWords: [],
  voiceWordsRead: 'unread',
  voiceWordHint: null,
};
