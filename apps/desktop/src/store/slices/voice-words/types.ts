import type { VoiceWordsState } from './state';

type WordParams = {
  readonly word: string;
};

type WordsParams = {
  readonly words: ReadonlyArray<string>;
};

type CorrectionsParams = WordsParams & {
  readonly field: HTMLElement;
};

export type AddedVoiceWord = 'added' | 'known' | 'failed';

export type VoiceWordsSlice = VoiceWordsState & {
  loadVoiceWords(): Promise<void>;
  noteVoiceCorrections(params: CorrectionsParams): Promise<boolean>;
  learnVoiceWord(params: WordParams): Promise<boolean>;
  addVoiceWord(params: WordParams): Promise<AddedVoiceWord>;
  removeVoiceWord(params: WordParams): Promise<boolean>;
  noteVoiceWordsUsed(params: WordsParams): Promise<void>;
  hideVoiceWordHint(): void;
};
