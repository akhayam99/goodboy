import { firstLineOf } from '../../../shared/utils/firstLineOf';

type Params = {
  readonly goal: string;
  readonly seeds: Iterable<string>;
  readonly seedTitle: string | null;
};

const CUT_END = /(?:…|\.\.\.)$/;

export const seededTitleOf = ({ goal, seeds, seedTitle }: Params): string | null => {
  if (seedTitle === null) {
    return null;
  }
  const first = firstLineOf({ text: goal });
  if (first === null) {
    return seedTitle;
  }
  const said = first.replace(CUT_END, '').trimEnd();
  const isFromSeed = [...seeds].some((seed) => {
    const [heading, ...words] = seed
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');
    return first === heading || words.some((line) => line.includes(said) || first.includes(line));
  });
  return isFromSeed ? seedTitle : first;
};
