type Params = {
  readonly token: string;
};

const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export const isUnspacedToken = ({ token }: Params): boolean => UNSPACED.test(token);
