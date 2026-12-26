import type { Token } from './fastTypes';

type Params = {
  readonly tokens: ReadonlyArray<Token>;
};

type SideParams = {
  readonly tokens: ReadonlyArray<Token>;
  readonly isEnd: boolean;
};

const FILLERS: ReadonlyArray<ReadonlyArray<string>> = [
  ['s', 'il', 'vous', 'plait'],
  ['per', 'favore'],
  ['per', 'piacere'],
  ['per', 'cortesia'],
  ['por', 'favor'],
  ['please'],
  ['pls'],
  ['bitte'],
  ['ehm'],
  ['uh'],
  ['um'],
  ['eh'],
  ['mmm'],
  ['hmm'],
  ['allora'],
  ['dunque'],
  ['ma'],
  ['good', 'boy'],
];

const fillerAt = ({ tokens, isEnd }: SideParams): number => {
  for (const filler of FILLERS) {
    if (filler.length > tokens.length) {
      continue;
    }
    const window = isEnd
      ? tokens.slice(tokens.length - filler.length)
      : tokens.slice(0, filler.length);
    if (window.every((token, index) => token.key === filler[index])) {
      return filler.length;
    }
  }
  return 0;
};

export const trimFillers = ({ tokens }: Params): ReadonlyArray<Token> => {
  let rest = tokens;
  let size = fillerAt({ tokens: rest, isEnd: false });
  while (size > 0) {
    rest = rest.slice(size);
    size = fillerAt({ tokens: rest, isEnd: false });
  }
  size = fillerAt({ tokens: rest, isEnd: true });
  while (size > 0) {
    rest = rest.slice(0, rest.length - size);
    size = fillerAt({ tokens: rest, isEnd: true });
  }
  return rest;
};
