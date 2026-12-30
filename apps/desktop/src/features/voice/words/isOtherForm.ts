type Params = {
  readonly heard: string;
  readonly word: string;
};

type TextParams = {
  readonly text: string;
};

const MIN_STEM = 3;
const ENDINGS: ReadonlySet<string> = new Set([
  '',
  's',
  'es',
  'd',
  'ed',
  'ing',
  'er',
  'ly',
  'a',
  'e',
  'i',
  'o',
  'he',
  'hi',
  'ato',
  'ata',
  'ati',
  'ate',
  'are',
  'ere',
  'ire',
  'ito',
  'ando',
  'endo',
]);

const lettersOf = ({ text }: TextParams): string =>
  text
    .normalize('NFD')
    .replace(/[^\p{L}]/gu, '')
    .toLowerCase();

export const isOtherForm = ({ heard, word }: Params): boolean => {
  const from = lettersOf({ text: heard });
  const to = lettersOf({ text: word });
  if (from === to) {
    return false;
  }
  let stem = 0;
  while (stem < from.length && from[stem] === to[stem]) {
    stem += 1;
  }
  return stem >= MIN_STEM && ENDINGS.has(from.slice(stem)) && ENDINGS.has(to.slice(stem));
};
