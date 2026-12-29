import { taskStemOf } from './taskStemOf';

type Params = {
  readonly stem: string;
  readonly words: ReadonlyArray<string>;
};

const SHORTEST_START = 4;
const SHORTEST_INSIDE = 5;

export const isStemIn = ({ stem, words }: Params): boolean => {
  if (stem.length < SHORTEST_START || /^\d+$/u.test(stem)) {
    return words.some((word) => word === stem || taskStemOf({ word }) === stem);
  }
  return words.some(
    (word) => word.startsWith(stem) || (stem.length >= SHORTEST_INSIDE && word.includes(stem)),
  );
};
