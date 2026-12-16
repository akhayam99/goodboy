import { wordsOf } from './wordsOf';

type Params = {
  readonly spoken: string;
};

export type TierDirection = 'up' | 'down';

const UP_WORDS: ReadonlySet<string> = new Set([
  'strong',
  'stronger',
  'strongest',
  'better',
  'best',
  'smart',
  'smarter',
  'forte',
  'potente',
  'migliore',
  'fuerte',
  'puissant',
  'stark',
  'starker',
]);

const DOWN_WORDS: ReadonlySet<string> = new Set([
  'cheap',
  'cheaper',
  'cheapest',
  'fast',
  'faster',
  'economico',
  'veloce',
  'barato',
  'rapido',
  'rapide',
  'billig',
  'schnell',
]);

export const tierDirectionOf = ({ spoken }: Params): TierDirection | null => {
  const words = wordsOf({ text: spoken });
  if (words.some((word) => UP_WORDS.has(word))) {
    return 'up';
  }
  return words.some((word) => DOWN_WORDS.has(word)) ? 'down' : null;
};
