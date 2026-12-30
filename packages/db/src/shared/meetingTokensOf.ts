import { COMMON_SHORT_WORDS } from './commonShortWords';
import { isUnspacedToken } from './isUnspacedToken';
import { searchTokens } from './searchTokens';

type Params = {
  readonly text: string;
};

type TokenParams = {
  readonly token: string;
};

const MAX_TOKENS = 6;
const LONG = 6;

const meetingStemOf = ({ token }: TokenParams): string =>
  token.length >= LONG && !isUnspacedToken({ token }) ? token.slice(0, -1) : token;

export const meetingTokensOf = ({ text }: Params): ReadonlyArray<string> => {
  const all = searchTokens({ text });
  const telling = all.filter((token) => !COMMON_SHORT_WORDS.has(token));
  const kept = telling.length === 0 ? all : telling;
  return [...new Set(kept.map((token) => meetingStemOf({ token })))].slice(0, MAX_TOKENS);
};
