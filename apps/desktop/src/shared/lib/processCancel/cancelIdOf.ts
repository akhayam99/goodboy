import { CancelledError } from './CancelledError';
import { CANCEL_TOKENS } from './cancelTokens';

type Params = {
  readonly key: string;
};

export const cancelIdOf = ({ key }: Params): string | undefined => {
  const token = CANCEL_TOKENS.get(key);
  if (token === undefined) {
    return undefined;
  }
  if (token.isCancelled) {
    throw new CancelledError();
  }
  return token.id;
};
