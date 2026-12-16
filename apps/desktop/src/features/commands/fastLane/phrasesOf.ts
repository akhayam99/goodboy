import type { CommandPhrases } from '../commandPhrases';

type Params = {
  readonly phrases: CommandPhrases;
};

export const phrasesOf = ({ phrases }: Params): ReadonlyArray<string> => [
  ...phrases.it,
  ...phrases.en,
  ...(phrases.es ?? []),
  ...(phrases.fr ?? []),
  ...(phrases.de ?? []),
];
