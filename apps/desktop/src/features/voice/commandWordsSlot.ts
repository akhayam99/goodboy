import type { VoiceLanguageHints } from './voiceTypes';

type WordsParams = {
  readonly languages: VoiceLanguageHints['offered'];
};

type CommandWords = Readonly<{ [language: string]: ReadonlyArray<string> }>;

type CommandWordsSlot = {
  words: ((params: WordsParams) => CommandWords) | null;
};

export const commandWordsSlot: CommandWordsSlot = { words: null };
