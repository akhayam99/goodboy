import type { VoiceWord } from '../../../store/slices/voice-words/state';
import { snapNamesOf } from '../snapNamesOf';
import { mendingWordsOf } from './mendingWordsOf';

type Params = {
  readonly text: string;
  readonly words: ReadonlyArray<VoiceWord>;
};

export const usedWordsOf = ({ text, words }: Params): ReadonlyArray<string> => {
  if (words.length === 0) {
    return [];
  }
  const said = snapNamesOf({ text, names: [], words: mendingWordsOf({ words }) }).toLowerCase();
  return words.filter(({ word }) => said.includes(word.toLowerCase())).map(({ word }) => word);
};
