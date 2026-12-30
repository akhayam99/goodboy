type Params = {
  readonly before: string;
  readonly text: string;
  readonly field: string;
  readonly names: ReadonlyArray<string>;
};

type WordParams = {
  readonly word: string;
};

type NameParams = Pick<Params, 'field' | 'names'> & WordParams;

const SENTENCE_START = /(?:^|[.!?:\u2026]|\n)$/u;
const ENGLISH_I = /^I(?:['\u2019]\p{L}+)?$/u;

const isOneCapital = ({ word }: WordParams): boolean => /^\p{Lu}[\p{Ll}'\u2019]*$/u.test(word);

const isName = ({ word, field, names }: NameParams): boolean => {
  const isKnown = names.some((name) => name.split(/\s+/u).includes(word));
  return isKnown || new RegExp(`[\\p{L},] ${word}(?![\\p{L}])`, 'u').test(field);
};

export const firstWordCaseOf = ({ before, text, field, names }: Params): string => {
  const lead = before.replace(/[ \t([{\u00ab\u201c\u2018"]+$/u, '');
  if (SENTENCE_START.test(lead)) {
    return text;
  }
  const word = /^[\p{L}'\u2019]+/u.exec(text)?.[0] ?? '';
  if (!isOneCapital({ word }) || ENGLISH_I.test(word) || isName({ word, field, names })) {
    return text;
  }
  return `${word.charAt(0).toLowerCase()}${text.slice(1)}`;
};
