type Params = {
  readonly text: string;
};

const STOP_WORDS: ReadonlySet<string> = new Set([
  'the',
  'and',
  'for',
  'this',
  'that',
  'with',
  'una',
  'uno',
  'del',
  'della',
  'dei',
  'delle',
  'per',
  'con',
  'che',
  'please',
  'lo',
  'gli',
  'nel',
  'nella',
  'questo',
  'questa',
  'quel',
  'quella',
  'one',
  'can',
  'you',
  'puoi',
  'fammi',
  'voglio',
  'vorrei',
  'ora',
  'now',
  'poi',
  'then',
  'all',
  'from',
  'sul',
  'sulla',
]);

const STEM_LETTERS = 5;
const PLACEHOLDER = /\{[^}]*\}/gu;
const MARKS = /[̀-ͯ]/gu;
const SPLIT = /[^\p{L}\p{N}]+/u;
const CAMEL = /([a-z])([A-Z])/gu;

export const wordsOf = ({ text }: Params): ReadonlyArray<string> =>
  text
    .replace(PLACEHOLDER, ' ')
    .replace(CAMEL, '$1 $2')
    .normalize('NFD')
    .replace(MARKS, '')
    .toLowerCase()
    .split(SPLIT)
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word))
    .map((word) => (word.length > STEM_LETTERS ? word.slice(0, STEM_LETTERS) : word));
