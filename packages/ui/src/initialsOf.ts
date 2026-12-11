type Params = {
  readonly name: string;
  readonly count: 1 | 2;
};

type LetterParams = {
  readonly word: string;
};

const letterOf = ({ word }: LetterParams): string => Array.from(word)[0] ?? '';

export const initialsOf = ({ name, count }: Params): string => {
  const words = name.split(/\s+/).filter((word) => word !== '');
  const first = words[0];
  if (first === undefined) {
    return '';
  }
  const last = words[words.length - 1];
  const letters =
    count === 2 && words.length > 1 && last !== undefined
      ? `${letterOf({ word: first })}${letterOf({ word: last })}`
      : letterOf({ word: first });
  return letters.toLocaleUpperCase();
};
