import { firstLineOf } from '../../../shared/utils/firstLineOf';

type Params = {
  readonly goal: string;
  readonly seeds: Iterable<string>;
  readonly seedTitle: string | null;
};

export const seededTitleOf = ({ goal, seeds, seedTitle }: Params): string | null => {
  if (seedTitle === null) {
    return null;
  }
  const first = firstLineOf({ text: goal });
  if (first === null) {
    return seedTitle;
  }
  const isFromSeed = [...seeds].some((seed) => {
    const [heading, ...words] = seed
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');
    return first === heading || words.some((line) => line.includes(first) || first.includes(line));
  });
  return isFromSeed ? seedTitle : first;
};
