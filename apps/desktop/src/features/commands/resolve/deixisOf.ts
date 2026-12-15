import { STOP_WORDS } from './stopWords';
import { wordsOf } from './wordsOf';

type Params = {
  readonly spoken: string;
};

export type Deixis = 'screen' | 'outcome';

const SCREEN_WORDS: ReadonlySet<string> = new Set([
  'this',
  'current',
  'here',
  'questa',
  'questo',
  'qui',
  'attuale',
  'corrente',
  'esta',
  'este',
  'aqui',
  'actual',
  'ici',
  'cette',
  'ce',
  'actuel',
  'actuelle',
  'diese',
  'dieser',
  'dieses',
  'hier',
  'aktuelle',
  'aktuellen',
]);

const OUTCOME_WORDS: ReadonlySet<string> = new Set([
  'that',
  'it',
  'quella',
  'quello',
  'quel',
  'esa',
  'ese',
  'eso',
  'cela',
  'ca',
  'es',
]);

export const deixisOf = ({ spoken }: Params): Deixis | null => {
  const words = wordsOf({ text: spoken }).filter((word) => !STOP_WORDS.has(word));
  if (words.length === 0) {
    return 'screen';
  }
  if (words.every((word) => SCREEN_WORDS.has(word))) {
    return 'screen';
  }
  if (words.every((word) => OUTCOME_WORDS.has(word))) {
    return 'outcome';
  }
  return null;
};
