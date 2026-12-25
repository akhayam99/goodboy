type Params = {
  readonly language: string | null;
};

const FIRST_WORDS: ReadonlyMap<string, string> = new Map([
  ['it', 'prima'],
  ['es', 'primera'],
  ['fr', 'première'],
  ['de', 'erste'],
]);

export const ordinalWordOf = ({ language }: Params): string =>
  FIRST_WORDS.get(language ?? '') ?? 'first';
