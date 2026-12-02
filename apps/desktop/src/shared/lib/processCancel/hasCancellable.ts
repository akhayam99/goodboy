import { CANCEL_TOKENS } from './cancelTokens';

type Params = {
  readonly key: string;
};

export const hasCancellable = ({ key }: Params): boolean => CANCEL_TOKENS.has(key);
