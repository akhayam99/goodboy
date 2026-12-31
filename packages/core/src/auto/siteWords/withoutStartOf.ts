import { FILLERS, politeStartOf } from './politeStarts';

type Params = {
  readonly words: ReadonlyArray<string>;
};

export const withoutStartOf = ({ words }: Params): ReadonlyArray<string> => {
  let rest = words;
  for (let hasMore = true; hasMore;) {
    const cut = Math.max(politeStartOf({ words: rest }), FILLERS.has(rest[0] ?? '') ? 1 : 0);
    rest = rest.slice(cut);
    hasMore = cut > 0;
  }
  return rest;
};
