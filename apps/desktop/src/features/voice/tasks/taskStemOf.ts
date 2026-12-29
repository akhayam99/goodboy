type Params = {
  readonly word: string;
};

const SHORTEST = 4;

export const taskStemOf = ({ word }: Params): string => {
  if (word.length > SHORTEST && word.endsWith('ies')) {
    return word.slice(0, -3);
  }
  if (word.length >= SHORTEST && /(?:[sxz]|sh)es$/u.test(word)) {
    return word.slice(0, -2);
  }
  const isPlural = word.length >= SHORTEST && /[^siu]s$|[^s]is$/u.test(word);
  const single = isPlural ? word.slice(0, -1) : word;
  if (single.length <= SHORTEST || !/[aeiouy]$/u.test(single)) {
    return single;
  }
  const stem = single.slice(0, -1);
  return stem.length > SHORTEST && /[cg]h$/u.test(stem) ? stem.slice(0, -1) : stem;
};
