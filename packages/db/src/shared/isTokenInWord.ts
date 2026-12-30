import { isUnspacedToken } from './isUnspacedToken';

type Params = {
  readonly token: string;
  readonly word: string;
};

export const isTokenInWord = ({ token, word }: Params): boolean =>
  isUnspacedToken({ token }) ? word.includes(token) : word.startsWith(token);
