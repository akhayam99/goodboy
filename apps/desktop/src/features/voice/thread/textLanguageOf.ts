import type { SpokenLanguage } from '../voiceTypes';
import { TEXT_LANGUAGE_WORDS } from './TEXT_LANGUAGE_WORDS';

type Params = {
  readonly text: string;
};

const WORD = /\p{L}+/gu;
const MIN_WORDS = 2;
const MARGIN = 2;

export const textLanguageOf = ({ text }: Params): SpokenLanguage | null => {
  const words = new Set(text.toLowerCase().normalize('NFC').match(WORD) ?? []);
  const [first, second] = [...TEXT_LANGUAGE_WORDS]
    .map(([language, known]) => ({
      language,
      count: [...words].filter((word) => known.has(word)).length,
    }))
    .sort((left, right) => right.count - left.count);
  if (first === undefined || first.count < MIN_WORDS) {
    return null;
  }
  return first.count >= (second?.count ?? 0) * MARGIN ? first.language : null;
};
