import type { SliceDeps } from '../../slice-types';
import type { VoiceWordsBook } from './state';
import { canStillLearn } from './voiceWordsChanges';

type Params = Pick<SliceDeps, 'set'> & {
  readonly book: VoiceWordsBook;
};

export const showVoiceWords = ({ set, book }: Params): void =>
  set(({ voiceWordHint: hint }) => ({
    voiceWords: book.words,
    voiceWordsRead: 'ready',
    voiceWordHint: hint !== null && canStillLearn({ book, word: hint.word }) ? hint : null,
  }));
