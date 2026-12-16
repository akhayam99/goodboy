import { foldOf } from './foldOf';
import type { Token } from './fastTypes';
import { trimEdges } from './trimEdges';

type Params = {
  readonly text: string;
};

const WORD = /[^\s'’]+/gu;
const BREAK_END = /[,;.!?]$/u;

export const tokensOf = ({ text }: Params): ReadonlyArray<Token> => {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    const raw = match[0];
    const key = foldOf({ text: raw });
    if (key === '') {
      continue;
    }
    const start = match.index;
    tokens.push({
      key,
      lower: trimEdges({ text: raw }).toLowerCase(),
      start,
      end: start + raw.length,
      isBreak: BREAK_END.test(raw),
    });
  }
  return tokens;
};
