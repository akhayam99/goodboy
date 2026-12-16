type Params = {
  readonly text: string;
};

const MARKS = /\p{M}/gu;
const ALNUM = /^[\p{L}\p{N}]$/u;

type CharParams = {
  readonly ch: string;
};

type PairParams = {
  readonly ch: string;
  readonly previous: string;
};

const isAlnumChar = ({ ch }: CharParams): boolean => ALNUM.test(ch);

const startsCamelWord = ({ ch, previous }: PairParams): boolean =>
  ch !== ch.toLowerCase() && previous !== previous.toUpperCase();

export const wordsOf = ({ text }: Params): ReadonlyArray<string> => {
  const plain = text.normalize('NFD').replace(MARKS, '');
  const words: string[] = [];
  let current = '';
  let previous = '';
  for (const ch of plain) {
    if (!isAlnumChar({ ch })) {
      if (current.length > 0) {
        words.push(current);
      }
      current = '';
      previous = '';
      continue;
    }
    if (current.length > 0 && startsCamelWord({ ch, previous })) {
      words.push(current);
      current = '';
    }
    current += ch.toLowerCase();
    previous = ch;
  }
  if (current.length > 0) {
    words.push(current);
  }
  return words;
};
