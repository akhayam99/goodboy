import type { Token } from './fastTypes';

type Params = {
  readonly tokens: ReadonlyArray<Token>;
};

const CONJUNCTIONS: ReadonlySet<string> = new Set([
  'e',
  'ed',
  'poi',
  'dopo',
  'and',
  'then',
  'y',
  'luego',
  'despues',
  'et',
  'puis',
  'und',
  'dann',
]);

export const hasConjunction = ({ tokens }: Params): boolean =>
  tokens.some((token, index) => index > 0 && CONJUNCTIONS.has(token.lower));
